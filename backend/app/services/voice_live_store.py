"""Persistência local das transcrições de sessões Voice Live."""

from __future__ import annotations

import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from uuid import UUID, uuid4

DB_PATH = Path(__file__).resolve().parents[3] / "data" / "nexo.sqlite3"


def _connect() -> sqlite3.Connection:
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    connection = sqlite3.connect(DB_PATH, timeout=10)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA foreign_keys = ON")
    connection.execute(
        "CREATE TABLE IF NOT EXISTS voice_sessions (id TEXT PRIMARY KEY, language TEXT NOT NULL, started_at TEXT NOT NULL)"
    )
    connection.execute(
        "CREATE TABLE IF NOT EXISTS voice_messages (id INTEGER PRIMARY KEY AUTOINCREMENT, session_id TEXT NOT NULL REFERENCES voice_sessions(id) ON DELETE CASCADE, role TEXT NOT NULL CHECK(role IN ('user', 'assistant')), source_item_id TEXT NOT NULL, content TEXT NOT NULL, created_at TEXT NOT NULL, UNIQUE(session_id, role, source_item_id))"
    )
    return connection


def create_session(language: str) -> str:
    session_id = str(uuid4())
    with _connect() as connection:
        connection.execute(
            "INSERT INTO voice_sessions (id, language, started_at) VALUES (?, ?, ?)",
            (session_id, language, datetime.now(timezone.utc).isoformat()),
        )
    return session_id


def save_message(session_id: UUID, role: str, source_item_id: str, content: str) -> dict[str, object]:
    created_at = datetime.now(timezone.utc).isoformat()
    with _connect() as connection:
        connection.execute(
            "INSERT OR IGNORE INTO voice_messages (session_id, role, source_item_id, content, created_at) VALUES (?, ?, ?, ?, ?)",
            (str(session_id), role, source_item_id, content, created_at),
        )
        row = connection.execute(
            "SELECT id, session_id, role, content, created_at FROM voice_messages WHERE session_id = ? AND role = ? AND source_item_id = ?",
            (str(session_id), role, source_item_id),
        ).fetchone()
    return dict(row)


def list_messages(limit: int = 100) -> list[dict[str, object]]:
    with _connect() as connection:
        rows = connection.execute(
            "SELECT m.id, m.session_id, m.role, m.content, m.created_at FROM voice_messages m ORDER BY m.id DESC LIMIT ?",
            (limit,),
        ).fetchall()
    return [dict(row) for row in reversed(rows)]


def list_sessions(limit: int = 50) -> list[dict[str, object]]:
    with _connect() as connection:
        rows = connection.execute(
            "SELECT s.id, s.language, s.started_at, COALESCE((SELECT m.content FROM voice_messages m WHERE m.session_id = s.id AND m.role = 'user' ORDER BY m.id LIMIT 1), 'Conversa ao vivo') AS title FROM voice_sessions s ORDER BY s.started_at DESC LIMIT ?",
            (limit,),
        ).fetchall()
    return [dict(row) for row in rows]


def session_context(session_id: UUID, limit: int = 20) -> list[dict[str, str]]:
    with _connect() as connection:
        rows = connection.execute(
            "SELECT role, content FROM voice_messages WHERE session_id = ? ORDER BY id DESC LIMIT ?",
            (str(session_id), limit),
        ).fetchall()
    selected: list[dict[str, str]] = []
    remaining = 12_000
    for row in rows:
        if remaining <= 0:
            break
        content = row["content"][-remaining:]
        selected.append({"role": row["role"], "content": content})
        remaining -= len(content)
    return list(reversed(selected))


def session_exists(session_id: UUID) -> bool:
    with _connect() as connection:
        row = connection.execute("SELECT 1 FROM voice_sessions WHERE id = ?", (str(session_id),)).fetchone()
    return row is not None
