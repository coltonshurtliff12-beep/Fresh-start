# CSV Import System - Implementation Guide

## Overview

The CSV import system provides a robust, multi-stage process for importing accounts and journal entries into the accounting application. The system prioritizes data integrity and provides clear feedback to users about what succeeded and what failed.

## Architecture

### Database Models

#### Staging Tables
- **StagingAccountsImport**: Holds account import data before committing to main table
  - `import_batch_id`: Groups rows from the same import session
  - `row_number`: Line number in original CSV
  - `raw_json`: Complete row data as JSON for audit trail
  - `status`: VALID, INVALID, or IMPORTED
  - `error_message`: Validation error if applicable

- **StagingJournalImport**: Holds journal entry import data before committing
  - Similar structure with date, description, account_code, debit, credit fields

### ImportStatus Enum
```python
class ImportStatus(str, enum.Enum):
    VALID = "valid"
    INVALID = "invalid"
    IMPORTED = "imported"
```

## Backend API Endpoints

### Account Imports

#### 1. Dry-Run Validation (No Commit)
```
POST /api/import/accounts/dry-run
Content-Type: multipart/form-data

Returns: DryRunImportResponse
- total_rows: int
- valid_count: int
- invalid_count: int
- invalid_rows: list of {row_number, code, name, type, error}
```

**Use Case**: User wants to preview validation before staging

#### 2. Validate and Stage
```
POST /api/import/accounts/validate-and-stage
Content-Type: multipart/form-data

Returns: ImportSummaryResponse
- import_batch_id: str (UUID for this import session)
- total_rows: int
- valid_count: int
- invalid_count: int
- imported_count: 0 (not yet committed)
- invalid_rows: list
```

**Use Case**: Validate CSV and store in staging tables for review

#### 3. Retrieve Staged Rows
```
GET /api/import/accounts/staging/{import_batch_id}

Returns: list[StagingAccountImportResponse]
```

**Use Case**: Fetch all staged rows for a batch to review before commit

#### 4. Commit Staged Accounts
```
POST /api/import/accounts/commit?import_batch_id={id}

Returns: ImportResultResponse
- imported_count: int (successfully committed)
- skipped_count: int (invalid rows not imported)
- errors: list[str] (detailed error messages)
```

**Use Case**: Actually insert valid accounts into main table

#### 5. Export Invalid Rows
```
POST /api/import/accounts/invalid-export/{import_batch_id}

Returns: CSV file download
```

**Use Case**: Download a CSV of only the invalid rows for correction

### Journal Entry Imports

Same endpoint pattern as accounts but for `/api/import/journal-entries`:
- `/api/import/journal-entries/dry-run`
- `/api/import/journal-entries/validate-and-stage`
- `/api/import/journal-entries/commit?import_batch_id={id}`
- `/api/import/journal-entries/staging/{import_batch_id}`
- `/api/import/journal-entries/invalid-export/{import_batch_id}`

**Additional validation**: Journal entries must be balanced (total debits = total credits)

## Validation Rules

### Account Validation
- **Code** (required): Max 50 characters, must be unique
- **Name** (required): Max 255 characters
- **Type** (required): Must be one of [Asset, Liability, Equity, Revenue, Expense]

### Journal Entry Validation
- **Date** (required): YYYY-MM-DD format
- **Description** (required): Max 255 characters
- **AccountCode** (required): Must exist in Accounts table
- **Debit & Credit** (at least one required): Must be numeric, non-negative
- **Balance**: Total debits must equal total credits for each entry

## Usage Workflow

### Step 1: Upload File
```
User selects CSV file → Frontend calls dry-run validation
```

### Step 2: Review Validation Results
```
If any errors:
  - Show invalid rows with error messages
  - Allow user to download invalid rows for correction
If all valid:
  - Proceed to staging
```

### Step 3: Stage for Import
```
Frontend calls validate-and-stage endpoint
Backend stores all rows (valid + invalid) in staging tables
Returns batch ID for reference
```

### Step 4: Review or Commit
```
Option A: Download invalid rows, fix, and start over
Option B: Proceed to commit valid rows
```

### Step 5: Commit to Database
```
Frontend calls commit endpoint with batch ID
Backend inserts all valid staged rows into main tables
Returns count of imported vs skipped rows
```

## Frontend Components

### ImportAccountsPage.jsx
Multi-stage import UI with:
- Drag-and-drop file upload
- Dry-run validation button
- Summary cards showing valid/invalid counts
- Table of invalid rows with errors
- Download errors CSV button
- Final commit button
- Success confirmation

### ImportJournalPage.jsx
Same structure as AccountsPage with journal-specific validation

## Error Handling

### Non-Crash Policy
- **Row-level errors**: If row is invalid, store error and continue processing
- **CSV-level errors**: If file is unparseable, return 400 error before staging
- **Database errors**: On commit, catch and report but don't crash app

### User Feedback
- **Detailed error messages**: Each invalid row shows specific error reason
- **Progress indicators**: Show count of valid vs invalid rows
- **Downloadable errors**: Users can export invalid rows as CSV for bulk correction

## Example CSV Files

### Accounts CSV
```csv
Code,Name,Type
1000,Cash,Asset
1100,Accounts Receivable,Asset
2000,Accounts Payable,Liability
3000,Owner Equity,Equity
4000,Sales Revenue,Revenue
5000,Rent Expense,Expense
```

### Journal Entries CSV
```csv
Date,Description,AccountCode,Debit,Credit
2024-01-15,Opening balance,1000,10000.00,0
2024-01-15,Opening balance,3000,0,10000.00
2024-01-20,Rent payment,5000,1000.00,0
2024-01-20,Rent payment,1000,0,1000.00
```

## Testing

Run the validation unit tests:
```bash
cd backend
python -m pytest test_validators.py -v
```

Or with unittest:
```bash
python -m unittest test_validators.py
```

## Key Features

✅ **No Data Loss**: Invalid rows never crash the system
✅ **Transparent Validation**: Users see exactly what failed and why
✅ **Batch Processing**: All rows processed together, can review before commit
✅ **Audit Trail**: Raw JSON stored for each row
✅ **Recovery**: Can download errors, fix, and resubmit
✅ **Atomic Commits**: Once staged, a "commit" atomically inserts all valid rows

## Database Schema

```sql
-- Staging table for accounts
CREATE TABLE staging_accounts_import (
    id INTEGER PRIMARY KEY,
    import_batch_id VARCHAR NOT NULL,
    row_number INTEGER,
    raw_json TEXT,
    account_code VARCHAR,
    account_name VARCHAR,
    account_type VARCHAR,
    error_message VARCHAR,
    status VARCHAR,
    created_at DATETIME
);

-- Staging table for journal entries
CREATE TABLE staging_journal_import (
    id INTEGER PRIMARY KEY,
    import_batch_id VARCHAR NOT NULL,
    row_number INTEGER,
    raw_json TEXT,
    entry_date VARCHAR,
    description VARCHAR,
    account_code VARCHAR,
    debit VARCHAR,
    credit VARCHAR,
    error_message VARCHAR,
    status VARCHAR,
    created_at DATETIME
);
```

## Future Enhancements

- Batch import history tracking
- Ability to revert imports
- Template generation from existing data
- Scheduled/automated imports via API
- Import mappings for different CSV formats
- Duplicate detection and merging options
