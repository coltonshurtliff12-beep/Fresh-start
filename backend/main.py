import os
import io
import csv
import json
import uuid
from fastapi import FastAPI, Depends, HTTPException, Header, UploadFile, File, Query
from fastapi.responses import StreamingResponse
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from datetime import datetime, timedelta
from decimal import Decimal
from typing import Optional

from database import engine, get_db, Base
from models import User, Account, JournalEntry, JournalEntryLine, StagingAccountsImport, StagingJournalImport, ImportStatus, Workspace
from schemas import (
    UserLogin, TokenResponse, AccountCreate, AccountResponse, AccountUpdate,
    JournalEntryCreate, JournalEntryResponse, LedgerLineResponse, TrialBalanceLineResponse,
    ImportResultResponse, StagingAccountImportResponse, StagingJournalImportResponse,
    ImportSummaryResponse, DryRunImportResponse, WorkspaceCreate, WorkspaceResponse
)
from auth import hash_password, verify_password, create_access_token, verify_token
from validators import validate_account_row, validate_journal_row, parse_csv_rows

# Create tables on startup
Base.metadata.create_all(bind=engine)

app = FastAPI(title="QuickBooks MVP")

# CORS setup
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ============ DATABASE INITIALIZATION ============

def seed_database(db: Session):
    """Seed admin user, default workspace, and chart of accounts"""
    # Check if admin exists
    admin = db.query(User).filter(User.email == "admin@local").first()
    if not admin:
        admin = User(
            email="admin@local",
            hashed_password=hash_password("admin123"),
            is_active=True
        )
        db.add(admin)
        db.commit()

    # Create default workspace if none exists for admin
    workspace = db.query(Workspace).filter(Workspace.user_id == admin.id).first()
    if not workspace:
        workspace = Workspace(
            user_id=admin.id,
            name="Default Company",
            description="Default workspace for accounts and journal entries"
        )
        db.add(workspace)
        db.commit()

    # Check if accounts exist for this workspace
    if db.query(Account).filter(Account.workspace_id == workspace.id).count() == 0:
        default_accounts = [
            Account(workspace_id=workspace.id, code="1000", name="Cash", account_type="Asset"),
            Account(workspace_id=workspace.id, code="1100", name="Accounts Receivable", account_type="Asset"),
            Account(workspace_id=workspace.id, code="2000", name="Accounts Payable", account_type="Liability"),
            Account(workspace_id=workspace.id, code="3000", name="Owner's Equity", account_type="Equity"),
            Account(workspace_id=workspace.id, code="4000", name="Sales Revenue", account_type="Revenue"),
            Account(workspace_id=workspace.id, code="5000", name="Rent Expense", account_type="Expense"),
            Account(workspace_id=workspace.id, code="5100", name="Utilities Expense", account_type="Expense"),
            Account(workspace_id=workspace.id, code="5200", name="Supplies Expense", account_type="Expense"),
        ]
        db.add_all(default_accounts)
        db.commit()


# Seed on startup
@app.on_event("startup")
def startup():
    db = next(get_db())
    try:
        seed_database(db)
    finally:
        db.close()


# ============ UTILITIES ============

def get_current_user(authorization: Optional[str] = Header(None)):
    """Verify JWT token and return user email"""
    if not authorization:
        raise HTTPException(status_code=401, detail="Missing authorization header")
    
    parts = authorization.split()
    if len(parts) != 2 or parts[0].lower() != "bearer":
        raise HTTPException(status_code=401, detail="Invalid authorization header")
    
    token = parts[1]
    payload = verify_token(token)
    if not payload:
        raise HTTPException(status_code=401, detail="Invalid token")
    
    return payload.get("sub")


# ============ AUTH ROUTES ============

@app.post("/api/auth/login", response_model=TokenResponse)
def login(credentials: UserLogin, db: Session = Depends(get_db)):
    """Login and get JWT token"""
    user = db.query(User).filter(User.email == credentials.email).first()
    
    if not user or not verify_password(credentials.password, user.hashed_password):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    if not user.is_active:
        raise HTTPException(status_code=403, detail="User is inactive")
    
    access_token = create_access_token(data={"sub": user.email})
    return TokenResponse(access_token=access_token)


# ============ WORKSPACE ROUTES ============

@app.get("/api/workspaces", response_model=list[WorkspaceResponse])
def list_workspaces(
    db: Session = Depends(get_db),
    current_user: str = Depends(get_current_user)
):
    """List all workspaces for the current user"""
    user = db.query(User).filter(User.email == current_user).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    workspaces = db.query(Workspace).filter(Workspace.user_id == user.id).order_by(Workspace.name).all()
    return workspaces


@app.post("/api/workspaces", response_model=WorkspaceResponse)
def create_workspace(
    workspace_data: WorkspaceCreate,
    db: Session = Depends(get_db),
    current_user: str = Depends(get_current_user)
):
    """Create a new workspace for the current user"""
    user = db.query(User).filter(User.email == current_user).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    new_workspace = Workspace(
        user_id=user.id,
        name=workspace_data.name,
        description=workspace_data.description
    )
    db.add(new_workspace)
    db.commit()
    db.refresh(new_workspace)
    return new_workspace


@app.get("/api/workspaces/{workspace_id}", response_model=WorkspaceResponse)
def get_workspace(
    workspace_id: int,
    db: Session = Depends(get_db),
    current_user: str = Depends(get_current_user)
):
    """Get workspace details (verify ownership)"""
    user = db.query(User).filter(User.email == current_user).first()
    workspace = db.query(Workspace).filter(
        Workspace.id == workspace_id,
        Workspace.user_id == user.id
    ).first()
    
    if not workspace:
        raise HTTPException(status_code=404, detail="Workspace not found or unauthorized")
    return workspace


# ============ ACCOUNT ROUTES ============

@app.get("/api/accounts", response_model=list[AccountResponse])
def list_accounts(
    search: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: str = Depends(get_current_user)
):
    """List all active accounts (optionally filtered by search term)"""
    query = db.query(Account).filter(Account.is_active == True)
    
    if search:
        search_term = f"%{search.lower()}%"
        query = query.filter(
            (Account.code.ilike(search_term)) | (Account.name.ilike(search_term))
        )
    
    accounts = query.order_by(Account.code).all()
    return accounts


@app.post("/api/accounts", response_model=AccountResponse)
def create_account(
    account: AccountCreate,
    db: Session = Depends(get_db),
    current_user: str = Depends(get_current_user)
):
    """Create new account"""
    existing = db.query(Account).filter(Account.code == account.code).first()
    if existing:
        raise HTTPException(status_code=400, detail="Account code already exists")
    
    new_account = Account(
        code=account.code,
        name=account.name,
        account_type=account.account_type
    )
    db.add(new_account)
    db.commit()
    db.refresh(new_account)
    return new_account


@app.get("/api/accounts/{account_id}", response_model=AccountResponse)
def get_account(
    account_id: int,
    db: Session = Depends(get_db),
    current_user: str = Depends(get_current_user)
):
    """Get account by ID"""
    account = db.query(Account).filter(Account.id == account_id).first()
    if not account:
        raise HTTPException(status_code=404, detail="Account not found")
    return account


@app.put("/api/accounts/{account_id}", response_model=AccountResponse)
def update_account(
    account_id: int,
    account_update: AccountUpdate,
    db: Session = Depends(get_db),
    current_user: str = Depends(get_current_user)
):
    """Update account"""
    account = db.query(Account).filter(Account.id == account_id).first()
    if not account:
        raise HTTPException(status_code=404, detail="Account not found")
    
    # Check if deactivating and account has activity
    if account_update.is_active is not None and account_update.is_active == False:
        activity_count = db.query(JournalEntryLine).filter(JournalEntryLine.account_id == account_id).count()
        if activity_count > 0:
            raise HTTPException(
                status_code=400,
                detail=f"Cannot deactivate account with journal entry activity (found {activity_count} entries)"
            )
    
    if account_update.name is not None:
        account.name = account_update.name
    if account_update.is_active is not None:
        account.is_active = account_update.is_active
    
    db.commit()
    db.refresh(account)
    return account


# ============ JOURNAL ENTRY ROUTES ============

@app.post("/api/journal-entries", response_model=JournalEntryResponse)
def create_journal_entry(
    entry: JournalEntryCreate,
    db: Session = Depends(get_db),
    current_user: str = Depends(get_current_user)
):
    """Create journal entry with balanced debit/credit"""
    # Validate debit == credit
    total_debit = sum(Decimal(str(line.debit)) for line in entry.lines)
    total_credit = sum(Decimal(str(line.credit)) for line in entry.lines)
    
    if total_debit != total_credit:
        raise HTTPException(
            status_code=400,
            detail=f"Journal entry not balanced. Debits: {total_debit}, Credits: {total_credit}"
        )
    
    # Create journal entry
    new_entry = JournalEntry(
        entry_date=entry.entry_date,
        description=entry.description
    )
    
    # Add lines
    for line_data in entry.lines:
        account = db.query(Account).filter(Account.id == line_data.account_id).first()
        if not account:
            raise HTTPException(status_code=404, detail=f"Account {line_data.account_id} not found")
        
        line = JournalEntryLine(
            account_id=line_data.account_id,
            debit=line_data.debit,
            credit=line_data.credit
        )
        new_entry.lines.append(line)
    
    db.add(new_entry)
    db.commit()
    db.refresh(new_entry)
    return new_entry


# Moved to export/import section below


# ============ LEDGER ROUTES ============

@app.get("/api/ledger", response_model=list[LedgerLineResponse])
def get_ledger(
    account_id: Optional[int] = None,
    db: Session = Depends(get_db),
    current_user: str = Depends(get_current_user)
):
    """Get general ledger"""
    lines = []
    running_balances = {}
    
    entries = db.query(JournalEntry).order_by(JournalEntry.entry_date).all()
    
    for entry in entries:
        entry_lines = db.query(JournalEntryLine).filter(JournalEntryLine.journal_entry_id == entry.id).all()
        
        for line in entry_lines:
            account = db.query(Account).filter(Account.id == line.account_id).first()
            if not account:
                continue
            
            if account_id and line.account_id != account_id:
                continue
            
            key = line.account_id
            if key not in running_balances:
                running_balances[key] = 0
            
            debit = float(line.debit or 0)
            credit = float(line.credit or 0)
            
            if account.account_type in ["Asset", "Expense"]:
                balance = running_balances[key] + debit - credit
            else:
                balance = running_balances[key] - debit + credit
            
            running_balances[key] = balance
            
            lines.append(LedgerLineResponse(
                entry_date=entry.entry_date,
                account_code=account.code,
                account_name=account.name,
                description=entry.description,
                debit=debit,
                credit=credit,
                balance=balance
            ))
    
    return lines


# ============ TRIAL BALANCE ROUTES ============

@app.get("/api/trial-balance", response_model=list[TrialBalanceLineResponse])
def get_trial_balance(
    db: Session = Depends(get_db),
    current_user: str = Depends(get_current_user)
):
    """Get trial balance (account totals)"""
    accounts = db.query(Account).filter(Account.is_active == True).all()
    lines = []
    
    for account in accounts:
        journal_lines = db.query(JournalEntryLine).filter(JournalEntryLine.account_id == account.id).all()
        
        total_debit = Decimal(0)
        total_credit = Decimal(0)
        
        for line in journal_lines:
            total_debit += Decimal(str(line.debit or 0))
            total_credit += Decimal(str(line.credit or 0))
        
        lines.append(TrialBalanceLineResponse(
            account_code=account.code,
            account_name=account.name,
            debit=float(total_debit),
            credit=float(total_credit)
        ))
    
    return lines


# ============ EXPORT/IMPORT ROUTES ============

@app.get("/api/export/accounts")
def export_accounts(
    db: Session = Depends(get_db),
    current_user: str = Depends(get_current_user)
):
    """Export accounts to CSV"""
    accounts = db.query(Account).all()
    
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["Code", "Name", "Type", "Status"])
    
    for account in accounts:
        writer.writerow([
            account.code,
            account.name,
            account.account_type,
            "Active" if account.is_active else "Inactive"
        ])
    
    output.seek(0)
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=accounts.csv"}
    )


@app.get("/api/export/journal-entries")
def export_journal_entries(
    db: Session = Depends(get_db),
    current_user: str = Depends(get_current_user)
):
    """Export journal entries to CSV"""
    entries = db.query(JournalEntry).order_by(JournalEntry.entry_date).all()
    
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["Date", "Description", "Account Code", "Account Name", "Debit", "Credit"])
    
    for entry in entries:
        for line in entry.lines:
            writer.writerow([
                entry.entry_date.strftime("%Y-%m-%d"),
                entry.description,
                line.account.code,
                line.account.name,
                line.debit or 0,
                line.credit or 0
            ])
    
    output.seek(0)
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=journal_entries.csv"}
    )


@app.post("/api/import/accounts", response_model=ImportResultResponse)
async def import_accounts(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: str = Depends(get_current_user)
):
    """Import accounts from CSV file"""
    imported_count = 0
    skipped_count = 0
    errors = []
    
    try:
        contents = await file.read()
        text_stream = io.StringIO(contents.decode('utf-8'))
        reader = csv.DictReader(text_stream)
        
        for row_num, row in enumerate(reader, start=2):
            try:
                code = row.get('Code', '').strip()
                name = row.get('Name', '').strip()
                account_type = row.get('Type', '').strip()
                
                if not code or not name or not account_type:
                    errors.append(f"Row {row_num}: Missing required fields")
                    skipped_count += 1
                    continue
                
                if account_type not in ['Asset', 'Liability', 'Equity', 'Revenue', 'Expense']:
                    errors.append(f"Row {row_num}: Invalid account type '{account_type}'")
                    skipped_count += 1
                    continue
                
                # Check if account code already exists
                existing = db.query(Account).filter(Account.code == code).first()
                if existing:
                    errors.append(f"Row {row_num}: Account code '{code}' already exists")
                    skipped_count += 1
                    continue
                
                new_account = Account(
                    code=code,
                    name=name,
                    account_type=account_type,
                    is_active=True
                )
                db.add(new_account)
                imported_count += 1
            
            except Exception as e:
                errors.append(f"Row {row_num}: {str(e)}")
                skipped_count += 1
        
        db.commit()
    
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Invalid CSV file: {str(e)}")
    
    return ImportResultResponse(
        imported_count=imported_count,
        skipped_count=skipped_count,
        errors=errors
    )


# ============ ENHANCED JOURNAL ENTRIES ROUTES ============

@app.get("/api/journal-entries", response_model=list[JournalEntryResponse])
def list_journal_entries(
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: str = Depends(get_current_user)
):
    """List journal entries with optional date filtering"""
    query = db.query(JournalEntry)
    
    if start_date:
        try:
            start = datetime.fromisoformat(start_date).date()
            query = query.filter(JournalEntry.entry_date >= start)
        except ValueError:
            raise HTTPException(status_code=400, detail="Invalid start_date format (YYYY-MM-DD)")
    
    if end_date:
        try:
            end = datetime.fromisoformat(end_date).date()
            query = query.filter(JournalEntry.entry_date <= end)
        except ValueError:
            raise HTTPException(status_code=400, detail="Invalid end_date format (YYYY-MM-DD)")
    
    entries = query.order_by(JournalEntry.entry_date.desc()).all()
    return entries


# ============ CSV IMPORT WITH STAGING (NEW) ============

@app.post("/api/import/accounts/dry-run")
async def dry_run_import_accounts(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: str = Depends(get_current_user)
):
    """
    Validate accounts CSV without committing to database.
    Returns validation results for user review.
    """
    try:
        contents = await file.read()
        csv_content = contents.decode('utf-8')
        
        # Parse CSV
        rows, parse_error = parse_csv_rows(csv_content)
        if parse_error:
            raise HTTPException(status_code=400, detail=parse_error)
        
        valid_count = 0
        invalid_rows = []
        
        for row_num, row in enumerate(rows, start=2):
            is_valid, error_msg = validate_account_row(row, row_num)
            
            if not is_valid:
                invalid_rows.append({
                    "row_number": row_num,
                    "code": row.get('Code', ''),
                    "name": row.get('Name', ''),
                    "type": row.get('Type', ''),
                    "error": error_msg
                })
            else:
                # Check if code already exists
                existing = db.query(Account).filter(Account.code == row.get('Code', '').strip()).first()
                if existing:
                    invalid_rows.append({
                        "row_number": row_num,
                        "code": row.get('Code', ''),
                        "name": row.get('Name', ''),
                        "type": row.get('Type', ''),
                        "error": f"Account code '{row.get('Code', '')}' already exists"
                    })
                else:
                    valid_count += 1
        
        return DryRunImportResponse(
            total_rows=len(rows),
            valid_count=valid_count,
            invalid_count=len(invalid_rows),
            invalid_rows=invalid_rows
        )
    
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Failed to process CSV: {str(e)}")


@app.post("/api/import/accounts/validate-and-stage")
async def validate_and_stage_accounts(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: str = Depends(get_current_user)
):
    """
    Validate accounts CSV and stage all rows (valid and invalid) for review.
    Returns batch ID and summary of validation results.
    """
    import_batch_id = str(uuid.uuid4())
    
    try:
        contents = await file.read()
        csv_content = contents.decode('utf-8')
        
        # Parse CSV
        rows, parse_error = parse_csv_rows(csv_content)
        if parse_error:
            raise HTTPException(status_code=400, detail=parse_error)
        
        valid_count = 0
        invalid_count = 0
        
        for row_num, row in enumerate(rows, start=2):
            is_valid, error_msg = validate_account_row(row, row_num)
            status = ImportStatus.VALID if is_valid else ImportStatus.INVALID
            
            # Check for duplicate code in current database
            if is_valid:
                existing = db.query(Account).filter(Account.code == row.get('Code', '').strip()).first()
                if existing:
                    status = ImportStatus.INVALID
                    error_msg = f"Account code '{row.get('Code', '')}' already exists"
            
            staging_row = StagingAccountsImport(
                import_batch_id=import_batch_id,
                row_number=row_num,
                raw_json=json.dumps(row),
                account_code=row.get('Code', '').strip(),
                account_name=row.get('Name', '').strip(),
                account_type=row.get('Type', '').strip(),
                error_message=error_msg,
                status=status
            )
            
            db.add(staging_row)
            
            if status == ImportStatus.VALID:
                valid_count += 1
            else:
                invalid_count += 1
        
        db.commit()
        
        return ImportSummaryResponse(
            import_batch_id=import_batch_id,
            total_rows=len(rows),
            valid_count=valid_count,
            invalid_count=invalid_count,
            imported_count=0,
            invalid_rows=[]
        )
    
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Failed to process CSV: {str(e)}")


@app.post("/api/import/accounts/commit")
def commit_staged_accounts(
    import_batch_id: str = Query(...),
    db: Session = Depends(get_db),
    current_user: str = Depends(get_current_user)
):
    """
    Commit all valid staged accounts to the main accounts table.
    """
    staged_rows = db.query(StagingAccountsImport).filter(
        StagingAccountsImport.import_batch_id == import_batch_id,
        StagingAccountsImport.status == ImportStatus.VALID
    ).all()
    
    if not staged_rows:
        raise HTTPException(status_code=404, detail="No valid rows found to import")
    
    imported_count = 0
    errors = []
    
    for staged_row in staged_rows:
        try:
            new_account = Account(
                code=staged_row.account_code,
                name=staged_row.account_name,
                account_type=staged_row.account_type,
                is_active=True
            )
            db.add(new_account)
            staged_row.status = ImportStatus.IMPORTED
            imported_count += 1
        except Exception as e:
            errors.append(f"Row {staged_row.row_number}: {str(e)}")
            staged_row.status = ImportStatus.INVALID
            staged_row.error_message = str(e)
    
    db.commit()
    
    return ImportResultResponse(
        imported_count=imported_count,
        skipped_count=len(staged_rows) - imported_count,
        errors=errors
    )


@app.get("/api/import/accounts/staging/{import_batch_id}")
def get_staged_accounts(
    import_batch_id: str,
    db: Session = Depends(get_db),
    current_user: str = Depends(get_current_user)
):
    """Retrieve staged account rows for a batch."""
    staged_rows = db.query(StagingAccountsImport).filter(
        StagingAccountsImport.import_batch_id == import_batch_id
    ).order_by(StagingAccountsImport.row_number).all()
    
    return [StagingAccountImportResponse.from_orm(row) for row in staged_rows]


@app.post("/api/import/accounts/invalid-export/{import_batch_id}")
def export_invalid_accounts(
    import_batch_id: str,
    db: Session = Depends(get_db),
    current_user: str = Depends(get_current_user)
):
    """Export invalid rows from a staging batch as CSV."""
    invalid_rows = db.query(StagingAccountsImport).filter(
        StagingAccountsImport.import_batch_id == import_batch_id,
        StagingAccountsImport.status == ImportStatus.INVALID
    ).order_by(StagingAccountsImport.row_number).all()
    
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["Row Number", "Code", "Name", "Type", "Error"])
    
    for row in invalid_rows:
        writer.writerow([
            row.row_number,
            row.account_code,
            row.account_name,
            row.account_type,
            row.error_message
        ])
    
    output.seek(0)
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename=invalid_accounts_{import_batch_id[:8]}.csv"}
    )


# ============ JOURNAL ENTRIES CSV IMPORT WITH STAGING ============

@app.post("/api/import/journal-entries/dry-run")
async def dry_run_import_journal_entries(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: str = Depends(get_current_user)
):
    """
    Validate journal entries CSV without committing to database.
    """
    try:
        contents = await file.read()
        csv_content = contents.decode('utf-8')
        
        rows, parse_error = parse_csv_rows(csv_content)
        if parse_error:
            raise HTTPException(status_code=400, detail=parse_error)
        
        valid_count = 0
        invalid_rows = []
        
        for row_num, row in enumerate(rows, start=2):
            is_valid, error_msg = validate_journal_row(row, row_num)
            
            if not is_valid:
                invalid_rows.append({
                    "row_number": row_num,
                    "date": row.get('Date', ''),
                    "description": row.get('Description', ''),
                    "account_code": row.get('AccountCode', ''),
                    "debit": row.get('Debit', ''),
                    "credit": row.get('Credit', ''),
                    "error": error_msg
                })
            else:
                # Check if account code exists
                account_code = row.get('AccountCode', '').strip()
                account = db.query(Account).filter(Account.code == account_code).first()
                if not account:
                    invalid_rows.append({
                        "row_number": row_num,
                        "date": row.get('Date', ''),
                        "description": row.get('Description', ''),
                        "account_code": account_code,
                        "debit": row.get('Debit', ''),
                        "credit": row.get('Credit', ''),
                        "error": f"Account code '{account_code}' not found"
                    })
                else:
                    valid_count += 1
        
        return DryRunImportResponse(
            total_rows=len(rows),
            valid_count=valid_count,
            invalid_count=len(invalid_rows),
            invalid_rows=invalid_rows
        )
    
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Failed to process CSV: {str(e)}")


@app.post("/api/import/journal-entries/validate-and-stage")
async def validate_and_stage_journal_entries(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: str = Depends(get_current_user)
):
    """
    Validate journal entries CSV and stage all rows for review.
    """
    import_batch_id = str(uuid.uuid4())
    
    try:
        contents = await file.read()
        csv_content = contents.decode('utf-8')
        
        rows, parse_error = parse_csv_rows(csv_content)
        if parse_error:
            raise HTTPException(status_code=400, detail=parse_error)
        
        valid_count = 0
        invalid_count = 0
        
        for row_num, row in enumerate(rows, start=2):
            is_valid, error_msg = validate_journal_row(row, row_num)
            status = ImportStatus.VALID if is_valid else ImportStatus.INVALID
            
            # Check if account exists
            if is_valid:
                account_code = row.get('AccountCode', '').strip()
                account = db.query(Account).filter(Account.code == account_code).first()
                if not account:
                    status = ImportStatus.INVALID
                    error_msg = f"Account code '{account_code}' not found"
            
            staging_row = StagingJournalImport(
                import_batch_id=import_batch_id,
                row_number=row_num,
                raw_json=json.dumps(row),
                entry_date=row.get('Date', '').strip(),
                description=row.get('Description', '').strip(),
                account_code=row.get('AccountCode', '').strip(),
                debit=row.get('Debit', '').strip(),
                credit=row.get('Credit', '').strip(),
                error_message=error_msg,
                status=status
            )
            
            db.add(staging_row)
            
            if status == ImportStatus.VALID:
                valid_count += 1
            else:
                invalid_count += 1
        
        db.commit()
        
        return ImportSummaryResponse(
            import_batch_id=import_batch_id,
            total_rows=len(rows),
            valid_count=valid_count,
            invalid_count=invalid_count,
            imported_count=0,
            invalid_rows=[]
        )
    
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Failed to process CSV: {str(e)}")


@app.post("/api/import/journal-entries/commit")
def commit_staged_journal_entries(
    import_batch_id: str = Query(...),
    db: Session = Depends(get_db),
    current_user: str = Depends(get_current_user)
):
    """
    Commit all valid staged journal entries to the main tables.
    Validates balanced entries before committing.
    """
    staged_rows = db.query(StagingJournalImport).filter(
        StagingJournalImport.import_batch_id == import_batch_id,
        StagingJournalImport.status == ImportStatus.VALID
    ).order_by(StagingJournalImport.entry_date).all()
    
    if not staged_rows:
        raise HTTPException(status_code=404, detail="No valid rows found to import")
    
    # Group by entry date and description to validate as complete entries
    entries_dict = {}
    for row in staged_rows:
        key = (row.entry_date, row.description)
        if key not in entries_dict:
            entries_dict[key] = []
        entries_dict[key].append(row)
    
    imported_count = 0
    errors = []
    
    for (entry_date_str, description), journal_lines in entries_dict.items():
        try:
            # Validate balanced entry
            total_debit = Decimal(0)
            total_credit = Decimal(0)
            
            for line in journal_lines:
                debit = Decimal(line.debit) if line.debit else Decimal(0)
                credit = Decimal(line.credit) if line.credit else Decimal(0)
                total_debit += debit
                total_credit += credit
            
            if total_debit != total_credit:
                # Mark as invalid
                for line in journal_lines:
                    line.status = ImportStatus.INVALID
                    line.error_message = f"Entry not balanced. Debits: {total_debit}, Credits: {total_credit}"
                    errors.append(f"Row {line.row_number}: {line.error_message}")
                continue
            
            # Create journal entry
            entry_date = datetime.fromisoformat(entry_date_str).date()
            new_entry = JournalEntry(
                entry_date=entry_date,
                description=description
            )
            
            for line in journal_lines:
                account = db.query(Account).filter(Account.code == line.account_code).first()
                if not account:
                    raise HTTPException(status_code=404, detail=f"Account {line.account_code} not found")
                
                debit = Decimal(line.debit) if line.debit else Decimal(0)
                credit = Decimal(line.credit) if line.credit else Decimal(0)
                
                entry_line = JournalEntryLine(
                    account_id=account.id,
                    debit=debit,
                    credit=credit
                )
                new_entry.lines.append(entry_line)
                line.status = ImportStatus.IMPORTED
            
            db.add(new_entry)
            imported_count += 1
        
        except Exception as e:
            for line in journal_lines:
                line.status = ImportStatus.INVALID
                line.error_message = str(e)
                errors.append(f"Row {line.row_number}: {str(e)}")
    
    db.commit()
    
    return ImportResultResponse(
        imported_count=imported_count,
        skipped_count=len(staged_rows) - (imported_count * len(list(entries_dict.values())[0]) if entries_dict else 0),
        errors=errors
    )


@app.get("/api/import/journal-entries/staging/{import_batch_id}")
def get_staged_journal_entries(
    import_batch_id: str,
    db: Session = Depends(get_db),
    current_user: str = Depends(get_current_user)
):
    """Retrieve staged journal entry rows for a batch."""
    staged_rows = db.query(StagingJournalImport).filter(
        StagingJournalImport.import_batch_id == import_batch_id
    ).order_by(StagingJournalImport.row_number).all()
    
    return [StagingJournalImportResponse.from_orm(row) for row in staged_rows]


@app.post("/api/import/journal-entries/invalid-export/{import_batch_id}")
def export_invalid_journal_entries(
    import_batch_id: str,
    db: Session = Depends(get_db),
    current_user: str = Depends(get_current_user)
):
    """Export invalid rows from a staging batch as CSV."""
    invalid_rows = db.query(StagingJournalImport).filter(
        StagingJournalImport.import_batch_id == import_batch_id,
        StagingJournalImport.status == ImportStatus.INVALID
    ).order_by(StagingJournalImport.row_number).all()
    
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["Row Number", "Date", "Description", "Account Code", "Debit", "Credit", "Error"])
    
    for row in invalid_rows:
        writer.writerow([
            row.row_number,
            row.entry_date,
            row.description,
            row.account_code,
            row.debit,
            row.credit,
            row.error_message
        ])
    
    output.seek(0)
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename=invalid_journal_{import_batch_id[:8]}.csv"}
    )


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
