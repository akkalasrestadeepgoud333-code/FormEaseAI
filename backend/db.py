import os
import sqlite3
from pathlib import Path

DB_PATH = Path(os.getenv("FORMEASE_DB_PATH", "backend/data/formease.db"))


def connect() -> sqlite3.Connection:
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    connection = sqlite3.connect(DB_PATH, timeout=10, check_same_thread=False)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA foreign_keys = ON")
    connection.execute("PRAGMA journal_mode = WAL")
    return connection


def init_db() -> None:
    with connect() as connection:
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS users (
                id TEXT PRIMARY KEY,
                full_name TEXT NOT NULL,
                email TEXT NOT NULL UNIQUE,
                password_hash TEXT NOT NULL,
                phone TEXT,
                preferred_language TEXT NOT NULL DEFAULT 'English',
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            )
            """
        )
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS sessions (
                token_hash TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                expires_at TEXT NOT NULL,
                created_at TEXT NOT NULL,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            )
            """
        )
        connection.execute("CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id)")
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS facts (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                key TEXT NOT NULL,
                value TEXT NOT NULL,
                language TEXT NOT NULL DEFAULT 'English',
                updated_at TEXT NOT NULL,
                UNIQUE (user_id, key),
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            )
            """
        )
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS cases (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                message TEXT NOT NULL,
                language TEXT NOT NULL DEFAULT 'English',
                plan_json TEXT NOT NULL,
                created_at TEXT NOT NULL,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            )
            """
        )
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS documents (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                label TEXT NOT NULL,
                kind TEXT NOT NULL,
                text TEXT NOT NULL,
                created_at TEXT NOT NULL,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            )
            """
        )
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS generated_templates (
                key TEXT PRIMARY KEY,
                template_json TEXT NOT NULL,
                ocr_text TEXT NOT NULL DEFAULT '',
                created_at TEXT NOT NULL
            )
            """
        )
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS drafts (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                form_key TEXT NOT NULL,
                values_json TEXT NOT NULL,
                language TEXT NOT NULL DEFAULT 'English',
                created_at TEXT NOT NULL,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            )
            """
        )
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS field_provenance (
                id TEXT PRIMARY KEY,
                draft_id TEXT NOT NULL,
                field_key TEXT NOT NULL,
                value TEXT NOT NULL,
                source TEXT NOT NULL,
                actor TEXT NOT NULL,
                confidence TEXT NOT NULL,
                created_at TEXT NOT NULL,
                FOREIGN KEY (draft_id) REFERENCES drafts(id) ON DELETE CASCADE
            )
            """
        )
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS consents (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                purpose TEXT NOT NULL,
                version TEXT NOT NULL,
                accepted INTEGER NOT NULL,
                created_at TEXT NOT NULL,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            )
            """
        )
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS audit_events (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                event TEXT NOT NULL,
                detail TEXT NOT NULL,
                created_at TEXT NOT NULL,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            )
            """
        )
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS statuses (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                application TEXT NOT NULL,
                reference TEXT NOT NULL,
                stage TEXT NOT NULL,
                submitted_at TEXT NOT NULL,
                expected_days INTEGER NOT NULL DEFAULT 30,
                notes TEXT NOT NULL,
                language TEXT NOT NULL DEFAULT 'English',
                created_at TEXT NOT NULL,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            )
            """
        )
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS deadlines (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                title TEXT NOT NULL,
                due_date TEXT NOT NULL,
                source_url TEXT NOT NULL,
                notes TEXT NOT NULL,
                language TEXT NOT NULL DEFAULT 'English',
                created_at TEXT NOT NULL,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            )
            """
        )
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS grievances (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                language TEXT NOT NULL DEFAULT 'English',
                application TEXT NOT NULL,
                issue TEXT NOT NULL,
                draft TEXT NOT NULL,
                channel TEXT NOT NULL,
                created_at TEXT NOT NULL,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            )
            """
        )
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS recovery_drafts (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                title TEXT NOT NULL,
                form_key TEXT NOT NULL,
                values_json TEXT NOT NULL,
                state TEXT NOT NULL DEFAULT 'editing',
                language TEXT NOT NULL DEFAULT 'English',
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            )
            """
        )
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS ocr_reviews (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                draft_id TEXT NOT NULL DEFAULT '',
                field TEXT NOT NULL,
                raw_value TEXT NOT NULL,
                corrected_value TEXT NOT NULL,
                confidence REAL NOT NULL,
                status TEXT NOT NULL DEFAULT 'pending',
                created_at TEXT NOT NULL,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            )
            """
        )
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS alias_variants (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                fact_key TEXT NOT NULL,
                label TEXT NOT NULL,
                value TEXT NOT NULL,
                locale TEXT NOT NULL DEFAULT 'en',
                created_at TEXT NOT NULL,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            )
            """
        )
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS handoff_packets (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                application TEXT NOT NULL,
                content TEXT NOT NULL,
                redacted INTEGER NOT NULL DEFAULT 1,
                created_at TEXT NOT NULL,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            )
            """
        )
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS receipts (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                application TEXT NOT NULL,
                reference TEXT NOT NULL,
                sent_at TEXT NOT NULL,
                confirmation_text TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'unconfirmed',
                notes TEXT NOT NULL,
                created_at TEXT NOT NULL,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            )
            """
        )
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS consent_ledger (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                purpose TEXT NOT NULL,
                version TEXT NOT NULL,
                notice_text TEXT NOT NULL,
                accepted INTEGER NOT NULL,
                withdrawal_notes TEXT NOT NULL,
                created_at TEXT NOT NULL,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            )
            """
        )
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS document_ledger (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                label TEXT NOT NULL,
                issuer TEXT NOT NULL,
                issue_date TEXT NOT NULL,
                expiry_date TEXT NOT NULL,
                document_hash TEXT NOT NULL,
                last_used_form TEXT NOT NULL,
                notes TEXT NOT NULL,
                created_at TEXT NOT NULL,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            )
            """
        )
        connection.execute("CREATE INDEX IF NOT EXISTS idx_facts_user_id ON facts(user_id)")
        connection.execute("CREATE INDEX IF NOT EXISTS idx_cases_user_id ON cases(user_id)")
        connection.execute("CREATE INDEX IF NOT EXISTS idx_statuses_user_id ON statuses(user_id)")
        connection.execute("CREATE INDEX IF NOT EXISTS idx_deadlines_user_id ON deadlines(user_id)")
        connection.execute("CREATE INDEX IF NOT EXISTS idx_grievances_user_id ON grievances(user_id)")
        connection.execute("CREATE INDEX IF NOT EXISTS idx_recovery_drafts_user_id ON recovery_drafts(user_id)")
        connection.execute("CREATE INDEX IF NOT EXISTS idx_ocr_reviews_user_id ON ocr_reviews(user_id)")
        connection.execute("CREATE INDEX IF NOT EXISTS idx_alias_variants_user_id ON alias_variants(user_id)")
        connection.execute("CREATE INDEX IF NOT EXISTS idx_handoff_packets_user_id ON handoff_packets(user_id)")
        connection.execute("CREATE INDEX IF NOT EXISTS idx_receipts_user_id ON receipts(user_id)")
        connection.execute("CREATE INDEX IF NOT EXISTS idx_consent_ledger_user_id ON consent_ledger(user_id)")
        connection.execute("CREATE INDEX IF NOT EXISTS idx_document_ledger_user_id ON document_ledger(user_id)")
