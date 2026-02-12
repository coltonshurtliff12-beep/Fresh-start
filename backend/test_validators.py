"""
Unit tests for CSV import validators
"""
import unittest
from validators import (
    validate_account_row,
    validate_journal_row,
    parse_csv_rows,
    VALID_ACCOUNT_TYPES
)


class TestAccountValidation(unittest.TestCase):
    """Tests for account row validation"""

    def test_valid_account(self):
        """Valid account row should pass validation"""
        row = {'Code': '1000', 'Name': 'Cash', 'Type': 'Asset'}
        is_valid, error = validate_account_row(row, 2)
        self.assertTrue(is_valid)
        self.assertIsNone(error)

    def test_missing_code(self):
        """Account without code should fail"""
        row = {'Code': '', 'Name': 'Cash', 'Type': 'Asset'}
        is_valid, error = validate_account_row(row, 2)
        self.assertFalse(is_valid)
        self.assertIn('Code is required', error)

    def test_missing_name(self):
        """Account without name should fail"""
        row = {'Code': '1000', 'Name': '', 'Type': 'Asset'}
        is_valid, error = validate_account_row(row, 2)
        self.assertFalse(is_valid)
        self.assertIn('Name is required', error)

    def test_missing_type(self):
        """Account without type should fail"""
        row = {'Code': '1000', 'Name': 'Cash', 'Type': ''}
        is_valid, error = validate_account_row(row, 2)
        self.assertFalse(is_valid)
        self.assertIn('Type is required', error)

    def test_invalid_type(self):
        """Account with invalid type should fail"""
        row = {'Code': '1000', 'Name': 'Cash', 'Type': 'InvalidType'}
        is_valid, error = validate_account_row(row, 2)
        self.assertFalse(is_valid)
        self.assertIn('Type must be one of', error)

    def test_code_too_long(self):
        """Account code exceeding 50 characters should fail"""
        row = {
            'Code': 'a' * 51,
            'Name': 'Cash',
            'Type': 'Asset'
        }
        is_valid, error = validate_account_row(row, 2)
        self.assertFalse(is_valid)
        self.assertIn('Code must be 50 characters or less', error)

    def test_name_too_long(self):
        """Account name exceeding 255 characters should fail"""
        row = {
            'Code': '1000',
            'Name': 'a' * 256,
            'Type': 'Asset'
        }
        is_valid, error = validate_account_row(row, 2)
        self.assertFalse(is_valid)
        self.assertIn('Name must be 255 characters or less', error)

    def test_all_account_types_valid(self):
        """All valid account types should pass"""
        for account_type in VALID_ACCOUNT_TYPES:
            row = {'Code': '1000', 'Name': 'Test', 'Type': account_type}
            is_valid, error = validate_account_row(row, 2)
            self.assertTrue(is_valid, f"Type '{account_type}' should be valid")


class TestJournalValidation(unittest.TestCase):
    """Tests for journal entry row validation"""

    def test_valid_debit_entry(self):
        """Valid debit journal entry should pass"""
        row = {
            'Date': '2024-01-15',
            'Description': 'Opening balance',
            'AccountCode': '1000',
            'Debit': '1000.00',
            'Credit': '0'
        }
        is_valid, error = validate_journal_row(row, 2)
        self.assertTrue(is_valid)
        self.assertIsNone(error)

    def test_valid_credit_entry(self):
        """Valid credit journal entry should pass"""
        row = {
            'Date': '2024-01-15',
            'Description': 'Opening balance',
            'AccountCode': '2000',
            'Debit': '0',
            'Credit': '1000.00'
        }
        is_valid, error = validate_journal_row(row, 2)
        self.assertTrue(is_valid)
        self.assertIsNone(error)

    def test_missing_date(self):
        """Journal entry without date should fail"""
        row = {
            'Date': '',
            'Description': 'Test',
            'AccountCode': '1000',
            'Debit': '100',
            'Credit': '0'
        }
        is_valid, error = validate_journal_row(row, 2)
        self.assertFalse(is_valid)
        self.assertIn('Date is required', error)

    def test_invalid_date_format(self):
        """Journal entry with invalid date format should fail"""
        row = {
            'Date': '01/15/2024',  # Wrong format
            'Description': 'Test',
            'AccountCode': '1000',
            'Debit': '100',
            'Credit': '0'
        }
        is_valid, error = validate_journal_row(row, 2)
        self.assertFalse(is_valid)
        self.assertIn('Date must be in YYYY-MM-DD format', error)

    def test_missing_description(self):
        """Journal entry without description should fail"""
        row = {
            'Date': '2024-01-15',
            'Description': '',
            'AccountCode': '1000',
            'Debit': '100',
            'Credit': '0'
        }
        is_valid, error = validate_journal_row(row, 2)
        self.assertFalse(is_valid)
        self.assertIn('Description is required', error)

    def test_missing_account_code(self):
        """Journal entry without account code should fail"""
        row = {
            'Date': '2024-01-15',
            'Description': 'Test',
            'AccountCode': '',
            'Debit': '100',
            'Credit': '0'
        }
        is_valid, error = validate_journal_row(row, 2)
        self.assertFalse(is_valid)
        self.assertIn('AccountCode is required', error)

    def test_both_debit_and_credit_zero(self):
        """Journal entry with zero debit and credit should fail"""
        row = {
            'Date': '2024-01-15',
            'Description': 'Test',
            'AccountCode': '1000',
            'Debit': '0',
            'Credit': '0'
        }
        is_valid, error = validate_journal_row(row, 2)
        self.assertFalse(is_valid)
        self.assertIn('At least one of Debit or Credit must be non-zero', error)

    def test_negative_debit(self):
        """Journal entry with negative debit should fail"""
        row = {
            'Date': '2024-01-15',
            'Description': 'Test',
            'AccountCode': '1000',
            'Debit': '-100',
            'Credit': '0'
        }
        is_valid, error = validate_journal_row(row, 2)
        self.assertFalse(is_valid)
        self.assertIn('Debit must be non-negative', error)

    def test_negative_credit(self):
        """Journal entry with negative credit should fail"""
        row = {
            'Date': '2024-01-15',
            'Description': 'Test',
            'AccountCode': '1000',
            'Debit': '0',
            'Credit': '-100'
        }
        is_valid, error = validate_journal_row(row, 2)
        self.assertFalse(is_valid)
        self.assertIn('Credit must be non-negative', error)

    def test_invalid_debit_format(self):
        """Journal entry with non-numeric debit should fail"""
        row = {
            'Date': '2024-01-15',
            'Description': 'Test',
            'AccountCode': '1000',
            'Debit': 'abc',
            'Credit': '0'
        }
        is_valid, error = validate_journal_row(row, 2)
        self.assertFalse(is_valid)
        self.assertIn('Debit must be a valid number', error)

    def test_invalid_credit_format(self):
        """Journal entry with non-numeric credit should fail"""
        row = {
            'Date': '2024-01-15',
            'Description': 'Test',
            'AccountCode': '1000',
            'Debit': '0',
            'Credit': 'xyz'
        }
        is_valid, error = validate_journal_row(row, 2)
        self.assertFalse(is_valid)
        self.assertIn('Credit must be a valid number', error)

    def test_missing_both_debit_and_credit(self):
        """Journal entry without debit or credit should fail"""
        row = {
            'Date': '2024-01-15',
            'Description': 'Test',
            'AccountCode': '1000',
            'Debit': '',
            'Credit': ''
        }
        is_valid, error = validate_journal_row(row, 2)
        self.assertFalse(is_valid)
        self.assertIn('At least one of Debit or Credit must be provided', error)

    def test_description_too_long(self):
        """Journal entry with description exceeding 255 characters should fail"""
        row = {
            'Date': '2024-01-15',
            'Description': 'a' * 256,
            'AccountCode': '1000',
            'Debit': '100',
            'Credit': '0'
        }
        is_valid, error = validate_journal_row(row, 2)
        self.assertFalse(is_valid)
        self.assertIn('Description must be 255 characters or less', error)

    def test_decimal_amounts(self):
        """Journal entry with decimal amounts should pass"""
        row = {
            'Date': '2024-01-15',
            'Description': 'Test',
            'AccountCode': '1000',
            'Debit': '1234.56',
            'Credit': '0.00'
        }
        is_valid, error = validate_journal_row(row, 2)
        self.assertTrue(is_valid)


class TestCSVParsing(unittest.TestCase):
    """Tests for CSV parsing"""

    def test_valid_csv(self):
        """Valid CSV should parse correctly"""
        csv_content = "Code,Name,Type\n1000,Cash,Asset\n1100,AR,Asset"
        rows, error = parse_csv_rows(csv_content)
        self.assertIsNone(error)
        self.assertEqual(len(rows), 2)
        self.assertEqual(rows[0]['Code'], '1000')
        self.assertEqual(rows[1]['Code'], '1100')

    def test_empty_csv(self):
        """Empty CSV should return error"""
        csv_content = ""
        rows, error = parse_csv_rows(csv_content)
        self.assertIsNotNone(error)
        self.assertEqual(len(rows), 0)

    def test_csv_with_only_header(self):
        """CSV with only header and no data should return error"""
        csv_content = "Code,Name,Type"
        rows, error = parse_csv_rows(csv_content)
        self.assertIsNotNone(error)
        self.assertEqual(len(rows), 0)

    def test_csv_with_extra_columns(self):
        """CSV with extra columns should parse correctly"""
        csv_content = "Code,Name,Type,Status\n1000,Cash,Asset,Active"
        rows, error = parse_csv_rows(csv_content)
        self.assertIsNone(error)
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]['Code'], '1000')
        self.assertEqual(rows[0]['Status'], 'Active')


if __name__ == '__main__':
    unittest.main()
