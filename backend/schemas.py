from pydantic import BaseModel
from datetime import datetime
from typing import List, Optional


class UserLogin(BaseModel):
    email: str
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"


# ============ WORKSPACE SCHEMAS ============

class WorkspaceCreate(BaseModel):
    name: str
    description: Optional[str] = None


class WorkspaceResponse(BaseModel):
    id: int
    name: str
    description: Optional[str]
    created_at: datetime

    class Config:
        from_attributes = True


class AccountCreate(BaseModel):
    workspace_id: int
    code: str
    name: str
    account_type: str


class AccountUpdate(BaseModel):
    name: Optional[str] = None
    is_active: Optional[bool] = None


class AccountResponse(BaseModel):
    id: int
    code: str
    name: str
    account_type: str
    is_active: bool

    class Config:
        from_attributes = True


class JournalEntryLineCreate(BaseModel):
    account_id: int
    debit: float = 0
    credit: float = 0


class JournalEntryCreate(BaseModel):
    entry_date: datetime
    description: str
    lines: List[JournalEntryLineCreate]


class JournalEntryLineResponse(BaseModel):
    id: int
    account_id: int
    debit: float
    credit: float

    class Config:
        from_attributes = True


class JournalEntryResponse(BaseModel):
    id: int
    entry_date: datetime
    description: str
    lines: List[JournalEntryLineResponse]

    class Config:
        from_attributes = True


class LedgerLineResponse(BaseModel):
    entry_date: datetime
    account_code: str
    account_name: str
    description: str
    debit: float
    credit: float
    balance: float


class TrialBalanceLineResponse(BaseModel):
    account_code: str
    account_name: str
    debit: float
    credit: float


class ImportResultResponse(BaseModel):
    imported_count: int
    skipped_count: int
    errors: List[str]


# ============ CSV IMPORT SCHEMAS ============

class StagingAccountImportResponse(BaseModel):
    id: int
    import_batch_id: str
    row_number: int
    account_code: str
    account_name: str
    account_type: str
    error_message: Optional[str]
    status: str
    created_at: datetime

    class Config:
        from_attributes = True


class StagingJournalImportResponse(BaseModel):
    id: int
    import_batch_id: str
    row_number: int
    entry_date: str
    description: str
    account_code: str
    debit: str
    credit: str
    error_message: Optional[str]
    status: str
    created_at: datetime

    class Config:
        from_attributes = True


class ImportSummaryResponse(BaseModel):
    import_batch_id: str
    total_rows: int
    valid_count: int
    invalid_count: int
    imported_count: int
    invalid_rows: List[dict]  # List of invalid rows with errors
    
    
class DryRunImportResponse(BaseModel):
    operation: str = "dry_run"
    total_rows: int
    valid_count: int
    invalid_count: int
    invalid_rows: List[dict]  # List of invalid rows with errors
