"""
CSV validation utilities for account and journal entry imports
"""
import json
from datetime import datetime
from decimal import Decimal, InvalidOperation
from typing import Tuple, Dict, Any, Optional


VALID_ACCOUNT_TYPES = ["Asset", "Liability", "Equity", "Revenue", "Expense"]


def validate_account_row(row: Dict[str, Any], row_number: int) -> Tuple[bool, Optional[str]]:
    """
    Validate an account CSV row.
    
    Required fields: Code, Name, Type
    Returns: (is_valid: bool, error_message: Optional[str])
    """
    errors = []
    
    # Check required fields exist
    if not row.get('Code', '').strip():
        errors.append("Code is required")
    
    if not row.get('Name', '').strip():
        errors.append("Name is required")
    
    if not row.get('Type', '').strip():
        errors.append("Type is required")
    
    # Validate field values
    if row.get('Code', '').strip() and len(row.get('Code', '')) > 50:
        errors.append("Code must be 50 characters or less")
    
    if row.get('Name', '').strip() and len(row.get('Name', '')) > 255:
        errors.append("Name must be 255 characters or less")
    
    account_type = row.get('Type', '').strip()
    if account_type and account_type not in VALID_ACCOUNT_TYPES:
        errors.append(f"Type must be one of: {', '.join(VALID_ACCOUNT_TYPES)}")
    
    if errors:
        return False, "; ".join(errors)
    
    return True, None


def validate_journal_row(row: Dict[str, Any], row_number: int) -> Tuple[bool, Optional[str]]:
    """
    Validate a journal entry CSV row.
    
    Required fields: Date, Description, AccountCode, Debit, Credit
    At least one of Debit/Credit must be non-zero
    Returns: (is_valid: bool, error_message: Optional[str])
    """
    errors = []
    
    # Check required fields exist
    if not row.get('Date', '').strip():
        errors.append("Date is required")
    
    if not row.get('Description', '').strip():
        errors.append("Description is required")
    
    if not row.get('AccountCode', '').strip():
        errors.append("AccountCode is required")
    
    if not row.get('Debit', '').strip() and not row.get('Credit', '').strip():
        errors.append("At least one of Debit or Credit must be provided")
    
    # Validate date format
    date_str = row.get('Date', '').strip()
    if date_str:
        try:
            datetime.fromisoformat(date_str)
        except (ValueError, TypeError):
            errors.append(f"Date must be in YYYY-MM-DD format, got '{date_str}'")
    
    # Validate numeric fields
    debit_str = row.get('Debit', '').strip()
    if debit_str:
        try:
            debit = Decimal(debit_str)
            if debit < 0:
                errors.append("Debit must be non-negative")
        except (InvalidOperation, ValueError, TypeError):
            errors.append(f"Debit must be a valid number, got '{debit_str}'")
    
    credit_str = row.get('Credit', '').strip()
    if credit_str:
        try:
            credit = Decimal(credit_str)
            if credit < 0:
                errors.append("Credit must be non-negative")
        except (InvalidOperation, ValueError, TypeError):
            errors.append(f"Credit must be a valid number, got '{credit_str}'")
    
    # Check that at least one is non-zero
    try:
        debit = Decimal(debit_str) if debit_str else Decimal(0)
        credit = Decimal(credit_str) if credit_str else Decimal(0)
        if debit == 0 and credit == 0:
            errors.append("At least one of Debit or Credit must be non-zero")
    except InvalidOperation:
        pass  # Already caught above
    
    # Validate description length
    desc = row.get('Description', '').strip()
    if desc and len(desc) > 255:
        errors.append("Description must be 255 characters or less")
    
    # Validate account code length
    code = row.get('AccountCode', '').strip()
    if code and len(code) > 50:
        errors.append("AccountCode must be 50 characters or less")
    
    if errors:
        return False, "; ".join(errors)
    
    return True, None


def parse_csv_rows(csv_content: str) -> Tuple[list[Dict[str, str]], Optional[str]]:
    """
    Parse CSV content into list of dictionaries.
    
    Returns: (rows: list[Dict], error_message: Optional[str])
    """
    try:
        import csv
        import io
        
        text_stream = io.StringIO(csv_content)
        reader = csv.DictReader(text_stream)
        
        if not reader.fieldnames:
            return [], "CSV is empty or has no header row"
        
        rows = []
        for row in reader:
            rows.append(row)
        
        if not rows:
            return [], "CSV has headers but no data rows"
        
        return rows, None
    
    except Exception as e:
        return [], f"Failed to parse CSV: {str(e)}"
