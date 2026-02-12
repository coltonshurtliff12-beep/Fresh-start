# QuickBooks MVP

A simple QuickBooks-style accounting web app MVP built with FastAPI, React, SQLite, and SQLAlchemy.

## Features

- **Authentication**: JWT-based login with PBKDF2 password hashing
- **Chart of Accounts**: Full CRUD for account management
- **Journal Entries**: Create balanced double-entry bookkeeping records
- **General Ledger**: View transaction history by account
- **Trial Balance**: View account totals (debits/credits)
- **CSV Imports**: Robust bulk import for accounts and journal entries
- **Clean UI**: Simple, beginner-friendly interface

## Tech Stack

- **Backend**: FastAPI (Python) with SQLAlchemy ORM
- **Database**: SQLite (auto-created on startup)
- **Frontend**: React 18 + Vite
- **Authentication**: JWT tokens stored in browser localStorage

## Quick Start

### Prerequisites

- Python 3.8+
- Node.js 16+ with npm
- Bash shell

### Setup & Run

Make the scripts executable:

```bash
chmod +x run_backend.sh run_frontend.sh
```

**Terminal 1 - Start the Backend:**

```bash
./run_backend.sh
```

This will:
- Create a Python virtual environment (if needed)
- Install dependencies
- Create the SQLite database
- Seed the admin user and default chart of accounts
- Start the FastAPI server on `http://localhost:8000`

**Terminal 2 - Start the Frontend:**

```bash
./run_frontend.sh
```

This will:
- Install npm dependencies (if needed)
- Start the Vite dev server on `http://localhost:5173`
- Proxy `/api` requests to the backend

### Login

Once both servers are running, open http://localhost:5173 and login with:

- **Email**: `admin@local`
- **Password**: `admin123`

## Project Structure

```
repo/
├── backend/
│   ├── main.py              # FastAPI app with all routes (includes CSV import endpoints)
│   ├── models.py            # SQLAlchemy models (User, Account, JournalEntry, Staging tables)
│   ├── schemas.py           # Pydantic request/response schemas
│   ├── database.py          # Database connection setup
│   ├── auth.py              # JWT and password hashing utilities
│   ├── validators.py        # CSV validation logic (NEW)
│   ├── test_validators.py   # Unit tests for validators (NEW)
│   ├── requirements.txt      # Python dependencies
│   └── .gitignore
├── frontend/
│   ├── src/
│   │   ├── main.jsx         # React entry point
│   │   ├── App.jsx          # Router and layout
│   │   ├── api.js           # API client with fetch
│   │   └── pages/
│   │       ├── LoginPage.jsx
│   │       ├── AccountsPage.jsx
│   │       ├── JournalEntryPage.jsx
│   │       ├── LedgerPage.jsx
│   │       ├── TrialBalancePage.jsx
│   │       ├── ImportAccountsPage.jsx   # NEW
│   │       └── ImportJournalPage.jsx    # NEW
│   ├── index.html
│   ├── vite.config.js
│   ├── package.json
│   └── .gitignore
├── run_backend.sh           # Backend startup script
├── run_frontend.sh          # Frontend startup script
├── example_accounts.csv     # Sample accounts CSV (NEW)
├── example_journal_entries.csv  # Sample journal entries CSV (NEW)
├── example_accounts_invalid.csv # Invalid data example (NEW)
├── CSV_IMPORT_GUIDE.md      # Detailed CSV import documentation (NEW)
└── README.md
```

## API Endpoints

### Auth
- `POST /api/auth/login` - Login and get JWT token

### Accounts (CRUD)
- `GET /api/accounts` - List all active accounts
- `POST /api/accounts` - Create new account
- `GET /api/accounts/{id}` - Get account details
- `PUT /api/accounts/{id}` - Update account (name, active status)

### Account Imports (CSV) - NEW
- `POST /api/import/accounts/dry-run` - Validate CSV without staging
- `POST /api/import/accounts/validate-and-stage` - Validate and stage rows
- `GET /api/import/accounts/staging/{batch_id}` - Get staged rows
- `POST /api/import/accounts/commit?batch_id={id}` - Import valid rows
- `POST /api/import/accounts/invalid-export/{batch_id}` - Download errors as CSV

### Journal Entries
- `POST /api/journal-entries` - Create balanced entry
- `GET /api/journal-entries` - List all entries

### Journal Imports (CSV) - NEW
- `POST /api/import/journal-entries/dry-run` - Validate CSV without staging
- `POST /api/import/journal-entries/validate-and-stage` - Validate and stage rows
- `GET /api/import/journal-entries/staging/{batch_id}` - Get staged rows
- `POST /api/import/journal-entries/commit?batch_id={id}` - Import valid entries
- `POST /api/import/journal-entries/invalid-export/{batch_id}` - Download errors as CSV

### Reports
- `GET /api/ledger` - General ledger (all transactions)
- `GET /api/trial-balance` - Trial balance (account totals)

All endpoints (except login) require JWT token in `Authorization: Bearer <token>` header.

## Default Chart of Accounts

- **1000** - Cash (Asset)
- **1100** - Accounts Receivable (Asset)
- **2000** - Accounts Payable (Liability)
- **3000** - Owner's Equity (Equity)
- **4000** - Sales Revenue (Revenue)
- **5000** - Rent Expense (Expense)
- **5100** - Utilities Expense (Expense)
- **5200** - Supplies Expense (Expense)

## Key Features by Page

### Login Page
- Demo credentials pre-filled
- Simple JWT-based authentication

### Accounts Page
- View all active accounts with type badges
- Create new accounts with code, name, and type
- Activate/deactivate accounts

### Journal Entry Page
- Create balanced entries (debits must equal credits)
- Add multiple lines per entry
- Real-time balance validation

### Ledger Page
- View all transactions in chronological order
- Shows account code, name, description, debit/credit, and running balance

### Trial Balance Page
- Summary of all account balances
- Totals by debit and credit columns
- Used to verify bookkeeping records

### Import Accounts & Journal Entries Pages (NEW)
- **Multi-stage import process**: Upload → Validate → Review → Commit
- **Dry-run validation**: Validate CSV without writing to database
- **Detailed error reporting**: Shows exactly which rows failed and why
- **Error recovery**: Download invalid rows as CSV, fix, and resubmit
- **Batch processing**: All rows processed atomically once validated
- **Non-crashing**: Invalid rows never crash the app; system continues processing

## CSV Import Features

The import system uses a robust 3-stage process:

1. **Dry-Run Validation**: Upload a CSV to see validation results without touching the database
2. **Staging**: Store validated rows in staging tables for review before committing
3. **Commit**: Atomically insert all valid rows into main tables

### Supported CSV Formats

**Accounts CSV:**
```
Code,Name,Type
1000,Cash,Asset
1100,Accounts Receivable,Asset
```

**Journal Entries CSV:**
```
Date,Description,AccountCode,Debit,Credit
2024-01-15,Opening balance,1000,10000.00,0
2024-01-15,Opening balance,3000,0,10000.00
```

See `example_accounts.csv` and `example_journal_entries.csv` in repo root for complete examples.

### Validation Rules

**Accounts:**
- Code: Required, max 50 chars, must be unique
- Name: Required, max 255 chars
- Type: Required, must be Asset/Liability/Equity/Revenue/Expense

**Journal Entries:**
- Date: Required, YYYY-MM-DD format
- Description: Required, max 255 chars
- AccountCode: Required, must exist in Accounts
- Debit/Credit: At least one required, must be numeric and non-negative
- **Balance**: Total debits must equal total credits for each entry

For detailed import system documentation, see [CSV_IMPORT_GUIDE.md](CSV_IMPORT_GUIDE.md)

## Environment Variables

Backend respects these env vars (all have sensible defaults):

```bash
export DATABASE_URL="sqlite:///./app.db"
export SECRET_KEY="your-secret-key-change-in-production"
```

## Notes

- Passwords are hashed with PBKDF2 (100,000 iterations)
- JWT tokens expire after 30 minutes
- All amounts stored as DECIMAL(12,2) in database
- Journal entries are immutable (no updates/deletes in MVP)
- CORS enabled for localhost:5173

## Development

The app is ready for beginner learning or local prototyping. For production:
- Change the `SECRET_KEY` environment variable
- Use a real database (PostgreSQL recommended)
- Add proper error logging
- Add rate limiting
- Use HTTPS
- Add more validation and security checks

---

Build with ❤️ using FastAPI + React
