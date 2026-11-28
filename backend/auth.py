import base64
import hashlib
import hmac
import re
import secrets
import sqlite3
import uuid
from datetime import datetime, timedelta, timezone

from backend import db

EMAIL_RE = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]{2,}$")
PHONE_RE = re.compile(r"^\+?\d{7,15}$")
LANGUAGES = {"English", "Telugu", "Hindi"}
ITERATIONS = 200_000
SESSION_DAYS = 7


def now() -> str:
    return datetime.now(timezone.utc).isoformat()


def normalize_email(value: str) -> str:
    return (value or "").strip().lower()


def normalize_phone(value: str | None) -> str:
    return re.sub(r"[\s-]", "", value or "").strip()


def validate_registration(payload: dict) -> dict:
    full_name = (payload.get("full_name") or "").strip()
    email = normalize_email(payload.get("email") or "")
    password = payload.get("password") or ""
    phone = normalize_phone(payload.get("phone"))
    language = payload.get("preferred_language") or "English"

    if len(full_name) < 2 or len(full_name) > 80:
        raise ValueError("Full name must be between 2 and 80 characters")
    if not EMAIL_RE.match(email) or len(email) > 254:
        raise ValueError("Enter a valid email address")
    if len(password) < 8 or len(password) > 128:
        raise ValueError("Password must be between 8 and 128 characters")
    if not re.search(r"[A-Za-z]", password) or not re.search(r"\d", password):
        raise ValueError("Password must include at least one letter and one number")
    if phone and not PHONE_RE.match(phone):
        raise ValueError("Enter a valid phone number or leave it blank")
    if language not in LANGUAGES:
        raise ValueError("Preferred language must be English, Telugu or Hindi")

    return {
        "full_name": full_name,
        "email": email,
        "password": password,
        "phone": phone,
        "preferred_language": language,
    }


def validate_login(payload: dict) -> dict:
    email = normalize_email(payload.get("email") or "")
    password = payload.get("password") or ""
    if not EMAIL_RE.match(email):
        raise ValueError("Enter a valid email address")
    if not password:
        raise ValueError("Password is required")
    return {"email": email, "password": password}


def validate_profile(payload: dict, current: sqlite3.Row) -> dict:
    updates: dict[str, str] = {}

    if "full_name" in payload:
        full_name = (payload.get("full_name") or "").strip()
        if len(full_name) < 2 or len(full_name) > 80:
            raise ValueError("Full name must be between 2 and 80 characters")
        updates["full_name"] = full_name

    if "email" in payload:
        email = normalize_email(payload.get("email") or "")
        if not EMAIL_RE.match(email) or len(email) > 254:
            raise ValueError("Enter a valid email address")
        updates["email"] = email

    if "phone" in payload:
        phone = normalize_phone(payload.get("phone"))
        if phone and not PHONE_RE.match(phone):
            raise ValueError("Enter a valid phone number or leave it blank")
        updates["phone"] = phone

    if "preferred_language" in payload:
        language = payload.get("preferred_language")
        if language not in LANGUAGES:
            raise ValueError("Preferred language must be English, Telugu or Hindi")
        updates["preferred_language"] = language

    if not updates:
        raise ValueError("No profile changes were provided")
    return updates


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, ITERATIONS)
    return f"pbkdf2_sha256${ITERATIONS}${base64.b64encode(salt).decode()}${base64.b64encode(digest).decode()}"


def verify_password(password: str, stored: str) -> bool:
    try:
        algorithm, iterations, salt_text, digest_text = stored.split("$", 3)
        if algorithm != "pbkdf2_sha256":
            return False
        salt = base64.b64decode(salt_text)
        expected = base64.b64decode(digest_text)
        actual = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, int(iterations))
        return hmac.compare_digest(actual, expected)
    except Exception:
        return False


def profile_dict(row: sqlite3.Row) -> dict:
    return {
        "id": row["id"],
        "full_name": row["full_name"],
        "email": row["email"],
        "phone": row["phone"] or "",
        "preferred_language": row["preferred_language"],
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
    }


def create_user(values: dict) -> sqlite3.Row:
    user_id = str(uuid.uuid4())
    timestamp = now()
    with db.connect() as connection:
        connection.execute(
            """
            INSERT INTO users (id, full_name, email, password_hash, phone, preferred_language, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                user_id,
                values["full_name"],
                values["email"],
                hash_password(values["password"]),
                values["phone"],
                values["preferred_language"],
                timestamp,
                timestamp,
            ),
        )
        return connection.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()


def find_user_by_email(email: str) -> sqlite3.Row | None:
    with db.connect() as connection:
        return connection.execute("SELECT * FROM users WHERE email = ?", (email,)).fetchone()


def find_user_by_id(user_id: str) -> sqlite3.Row | None:
    with db.connect() as connection:
        return connection.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()


def update_user(user_id: str, updates: dict) -> sqlite3.Row:
    assignments = ", ".join(f"{key} = ?" for key in updates)
    values = list(updates.values()) + [now(), user_id]
    with db.connect() as connection:
        connection.execute(
            f"UPDATE users SET {assignments}, updated_at = ? WHERE id = ?",
            values,
        )
        return connection.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()


def create_session(user_id: str) -> str:
    token = secrets.token_urlsafe(32)
    token_hash = hashlib.sha256(token.encode("utf-8")).hexdigest()
    timestamp = now()
    expires_at = (datetime.now(timezone.utc) + timedelta(days=SESSION_DAYS)).isoformat()
    with db.connect() as connection:
        connection.execute("DELETE FROM sessions WHERE expires_at < ?", (timestamp,))
        connection.execute(
            "INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)",
            (token_hash, user_id, expires_at, timestamp),
        )
    return token


def find_user_by_session(token: str | None) -> sqlite3.Row | None:
    if not token:
        return None
    token_hash = hashlib.sha256(token.encode("utf-8")).hexdigest()
    with db.connect() as connection:
        return connection.execute(
            """
            SELECT users.* FROM users
            JOIN sessions ON sessions.user_id = users.id
            WHERE sessions.token_hash = ? AND sessions.expires_at > ?
            """,
            (token_hash, now()),
        ).fetchone()


def delete_session(token: str | None) -> None:
    if not token:
        return
    token_hash = hashlib.sha256(token.encode("utf-8")).hexdigest()
    with db.connect() as connection:
        connection.execute("DELETE FROM sessions WHERE token_hash = ?", (token_hash,))
