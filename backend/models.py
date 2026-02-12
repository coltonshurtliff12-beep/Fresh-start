from sqlalchemy import Column, Integer, String, Float, DateTime, Boolean, ForeignKey, DECIMAL, Text, Enum
from sqlalchemy.orm import relationship
from datetime import datetime
from database import Base
import enum


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String, unique=True, index=True)
    hashed_password = Column(String)
    is_active = Column(Boolean, default=True)

    workspaces = relationship("Workspace", back_populates="user")


class Workspace(Base):
    __tablename__ = "workspaces"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), index=True)
    name = Column(String, index=True)  # e.g., "Client A", "My Business"
    description = Column(String, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    user = relationship("User", back_populates="workspaces")
    accounts = relationship("Account", back_populates="workspace", cascade="all, delete-orphan")
    journal_entries = relationship("JournalEntry", back_populates="workspace", cascade="all, delete-orphan")


class Account(Base):
    __tablename__ = "accounts"

    id = Column(Integer, primary_key=True, index=True)
    workspace_id = Column(Integer, ForeignKey("workspaces.id"), index=True)
    code = Column(String, index=True)
    name = Column(String)
    account_type = Column(String)  # Asset, Liability, Equity, Revenue, Expense
    is_active = Column(Boolean, default=True)

    workspace = relationship("Workspace", back_populates="accounts")
    journal_lines = relationship("JournalEntryLine", back_populates="account")


class JournalEntry(Base):
    __tablename__ = "journal_entries"

    id = Column(Integer, primary_key=True, index=True)
    workspace_id = Column(Integer, ForeignKey("workspaces.id"), index=True)
    entry_date = Column(DateTime, default=datetime.utcnow)
    description = Column(String)
    created_at = Column(DateTime, default=datetime.utcnow)

    workspace = relationship("Workspace", back_populates="journal_entries")
    lines = relationship("JournalEntryLine", back_populates="journal_entry", cascade="all, delete-orphan")


class JournalEntryLine(Base):
    __tablename__ = "journal_entry_lines"

    id = Column(Integer, primary_key=True, index=True)
    journal_entry_id = Column(Integer, ForeignKey("journal_entries.id"))
    account_id = Column(Integer, ForeignKey("accounts.id"))
    debit = Column(DECIMAL(12, 2), default=0)
    credit = Column(DECIMAL(12, 2), default=0)

    journal_entry = relationship("JournalEntry", back_populates="lines")
    account = relationship("Account", back_populates="journal_lines")


# ============ CSV STAGING MODELS ============

class ImportStatus(str, enum.Enum):
    VALID = "valid"
    INVALID = "invalid"
    IMPORTED = "imported"


class StagingAccountsImport(Base):
    __tablename__ = "staging_accounts_import"

    id = Column(Integer, primary_key=True, index=True)
    import_batch_id = Column(String, index=True)  # To group multiple imports
    row_number = Column(Integer)
    raw_json = Column(Text)  # Store the original CSV row as JSON string
    account_code = Column(String)
    account_name = Column(String)
    account_type = Column(String)
    error_message = Column(String, nullable=True)
    status = Column(Enum(ImportStatus), default=ImportStatus.VALID)
    created_at = Column(DateTime, default=datetime.utcnow)


class StagingJournalImport(Base):
    __tablename__ = "staging_journal_import"

    id = Column(Integer, primary_key=True, index=True)
    import_batch_id = Column(String, index=True)  # To group multiple imports
    row_number = Column(Integer)
    raw_json = Column(Text)  # Store the original CSV row as JSON string
    entry_date = Column(String)  # Date as string initially
    description = Column(String)
    account_code = Column(String)
    debit = Column(String)  # As string initially for flexible parsing
    credit = Column(String)  # As string initially for flexible parsing
    error_message = Column(String, nullable=True)
    status = Column(Enum(ImportStatus), default=ImportStatus.VALID)
    created_at = Column(DateTime, default=datetime.utcnow)

