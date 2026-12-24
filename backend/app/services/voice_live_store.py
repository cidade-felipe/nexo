"""Persistência PostgreSQL de usuário, conversas ao vivo, imagens e memória."""

from __future__ import annotations

import base64
import binascii
import logging
import re
import unicodedata
from datetime import datetime, timezone
from threading import Lock
from typing import Any
from uuid import UUID, uuid4

import psycopg
from psycopg.rows import dict_row

from app.config.env import get_settings

LOGGER = logging.getLogger(__name__)
_SCHEMA_READY = False
_SCHEMA_LOCK = Lock()


class DatabaseNotConfigured(RuntimeError):
    """Raised when DATABASE_URL is missing or is not a PostgreSQL URL."""


class DatabaseUnavailable(RuntimeError):
    """Raised when the PostgreSQL connection or schema setup fails."""


SCHEMA_STATEMENTS = (
    """CREATE TABLE IF NOT EXISTS nexo_users (
        id TEXT PRIMARY KEY,
        display_name TEXT NOT NULL,
        created_at TEXT NOT NULL
    )""",
    "INSERT INTO nexo_users (id, display_name, created_at) VALUES ('local', 'Felipe', CURRENT_TIMESTAMP::text) ON CONFLICT (id) DO NOTHING",
    """CREATE TABLE IF NOT EXISTS voice_sessions (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL DEFAULT 'local' REFERENCES nexo_users(id) ON DELETE CASCADE,
        language TEXT NOT NULL,
        started_at TEXT NOT NULL
    )""",
    "ALTER TABLE voice_sessions ADD COLUMN IF NOT EXISTS user_id TEXT NOT NULL DEFAULT 'local'",
    """DO $$ BEGIN
        ALTER TABLE voice_sessions ADD CONSTRAINT voice_sessions_user_id_fkey
        FOREIGN KEY (user_id) REFERENCES nexo_users(id) ON DELETE CASCADE;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END $$""",
    """CREATE TABLE IF NOT EXISTS voice_messages (
        id BIGSERIAL PRIMARY KEY,
        session_id TEXT NOT NULL REFERENCES voice_sessions(id) ON DELETE CASCADE,
        role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
        source_item_id TEXT NOT NULL,
        content TEXT NOT NULL,
        created_at TEXT NOT NULL,
        UNIQUE (session_id, role, source_item_id)
    )""",
    """CREATE TABLE IF NOT EXISTS voice_images (
        id BIGSERIAL PRIMARY KEY,
        session_id TEXT NOT NULL REFERENCES voice_sessions(id) ON DELETE CASCADE,
        mime_type TEXT NOT NULL,
        image_data BYTEA NOT NULL,
        created_at TEXT NOT NULL
    )""",
    """CREATE TABLE IF NOT EXISTS user_memories (
        id BIGSERIAL PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES nexo_users(id) ON DELETE CASCADE,
        category TEXT NOT NULL CHECK (category IN ('identity', 'preference', 'project', 'other')),
        content TEXT NOT NULL CHECK (char_length(content) BETWEEN 1 AND 1200),
        source TEXT NOT NULL DEFAULT 'manual' CHECK (source IN ('manual', 'conversation')),
        source_session_id TEXT REFERENCES voice_sessions(id) ON DELETE SET NULL,
        source_excerpt TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
    )""",
    "CREATE INDEX IF NOT EXISTS user_memories_user_updated_idx ON user_memories (user_id, updated_at DESC)",
)


def _connect() -> psycopg.Connection[dict[str, Any]]:
    global _SCHEMA_READY
    settings = get_settings()
    if not settings.database_configured:
        raise DatabaseNotConfigured("Configure DATABASE_HOST, DATABASE_NAME e DATABASE_USER, ou use DATABASE_URL.")

    connection: psycopg.Connection[dict[str, Any]] | None = None
    try:
        connection_options: dict[str, Any] = {"row_factory": dict_row, "connect_timeout": 5}
        separate_settings = all((settings.database_host, settings.database_name, settings.database_user))
        if separate_settings:
            connection_options.update({
                "host": settings.database_host,
                "port": settings.database_port,
                "dbname": settings.database_name,
                "user": settings.database_user,
                "password": settings.database_password,
                "sslmode": settings.database_sslmode,
            })
            connection = psycopg.connect(**connection_options)
        else:
            connection = psycopg.connect(settings.database_url, **connection_options)
        if not _SCHEMA_READY:
            with _SCHEMA_LOCK:
                if not _SCHEMA_READY:
                    with connection.cursor() as cursor:
                        for statement in SCHEMA_STATEMENTS:
                            cursor.execute(statement)
                    connection.commit()
                    _SCHEMA_READY = True
        return connection
    except psycopg.Error as error:
        if connection is not None:
            connection.close()
        LOGGER.warning("PostgreSQL connection or schema initialization failed.")
        raise DatabaseUnavailable("PostgreSQL indisponível.") from error


def create_session(language: str) -> str:
    session_id = str(uuid4())
    with _connect() as connection:
        connection.execute(
            "INSERT INTO voice_sessions (id, language, started_at) VALUES (%s, %s, %s)",
            (session_id, language, datetime.now(timezone.utc).isoformat()),
        )
    return session_id


def list_memories(user_id: str = "local") -> list[dict[str, object]]:
    with _connect() as connection:
        rows = connection.execute(
            "SELECT id, category, content, source, source_session_id, source_excerpt, created_at, updated_at "
            "FROM user_memories WHERE user_id = %s ORDER BY updated_at DESC, id DESC",
            (user_id,),
        ).fetchall()
    return [dict(row) for row in rows]


def create_memory(category: str, content: str, source_excerpt: str = "", source_session_id: str | None = None, user_id: str = "local") -> dict[str, object]:
    now = datetime.now(timezone.utc).isoformat()
    with _connect() as connection:
        row = connection.execute(
            "INSERT INTO user_memories (user_id, category, content, source, source_session_id, source_excerpt, created_at, updated_at) "
            "VALUES (%s, %s, %s, 'manual', %s, %s, %s, %s) RETURNING id, category, content, source, source_session_id, source_excerpt, created_at, updated_at",
            (user_id, category, content, source_session_id, source_excerpt, now, now),
        ).fetchone()
    if row is None:
        raise DatabaseUnavailable("Não foi possível salvar a memória.")
    return dict(row)


def update_memory(memory_id: int, category: str, content: str, user_id: str = "local") -> dict[str, object] | None:
    now = datetime.now(timezone.utc).isoformat()
    with _connect() as connection:
        row = connection.execute(
            "UPDATE user_memories SET category = %s, content = %s, updated_at = %s "
            "WHERE id = %s AND user_id = %s "
            "RETURNING id, category, content, source, source_session_id, source_excerpt, created_at, updated_at",
            (category, content, now, memory_id, user_id),
        ).fetchone()
    return dict(row) if row else None


def delete_memory(memory_id: int, user_id: str = "local") -> bool:
    with _connect() as connection:
        cursor = connection.execute("DELETE FROM user_memories WHERE id = %s AND user_id = %s", (memory_id, user_id))
    return cursor.rowcount > 0


def relevant_memories(query: str, limit: int = 8, user_id: str = "local") -> list[dict[str, object]]:
    memories = list_memories(user_id)
    def terms(value: str) -> set[str]:
        normalized = unicodedata.normalize("NFKD", value.casefold())
        plain = "".join(character for character in normalized if not unicodedata.combining(character))
        return set(re.findall(r"[a-z0-9]{3,}", plain))

    words = terms(query)
    ranked: list[tuple[int, int, dict[str, object]]] = []
    for item in memories:
        content = str(item["content"])
        content_terms = terms(content)
        score = len(words & content_terms)
        if item["category"] == "identity" and score == 0:
            score = 1
        if score:
            ranked.append((score, int(item["id"]), item))
    ranked.sort(key=lambda row: (-row[0], -row[1]))
    return [item for _, _, item in ranked[:max(1, min(limit, 12))]]


def save_message(session_id: UUID, role: str, source_item_id: str, content: str) -> dict[str, object]:
    created_at = datetime.now(timezone.utc).isoformat()
    with _connect() as connection:
        connection.execute(
            "INSERT INTO voice_messages (session_id, role, source_item_id, content, created_at) "
            "VALUES (%s, %s, %s, %s, %s) ON CONFLICT (session_id, role, source_item_id) DO NOTHING",
            (str(session_id), role, source_item_id, content, created_at),
        )
        row = connection.execute(
            "SELECT id, session_id, role, content, created_at FROM voice_messages "
            "WHERE session_id = %s AND role = %s AND source_item_id = %s",
            (str(session_id), role, source_item_id),
        ).fetchone()
    if row is None:
        raise DatabaseUnavailable("Não foi possível ler a mensagem salva.")
    return dict(row)


def list_messages(limit: int = 100) -> list[dict[str, object]]:
    with _connect() as connection:
        rows = connection.execute(
            "SELECT m.id, m.session_id, m.role, m.content, m.created_at FROM voice_messages m "
            "ORDER BY m.id DESC LIMIT %s",
            (limit,),
        ).fetchall()
    return [dict(row) for row in reversed(rows)]


def list_sessions(limit: int = 50) -> list[dict[str, object]]:
    with _connect() as connection:
        rows = connection.execute(
            "SELECT s.id, s.language, s.started_at, COALESCE(("
            "SELECT m.content FROM voice_messages m WHERE m.session_id = s.id AND m.role = 'user' "
            "ORDER BY m.id LIMIT 1), 'Conversa ao vivo') AS title "
            "FROM voice_sessions s ORDER BY s.started_at DESC LIMIT %s",
            (limit,),
        ).fetchall()
    return [dict(row) for row in rows]


def session_exists(session_id: UUID) -> bool:
    with _connect() as connection:
        row = connection.execute(
            "SELECT 1 FROM voice_sessions WHERE id = %s",
            (str(session_id),),
        ).fetchone()
    return row is not None


def session_context(session_id: UUID, limit: int = 20) -> list[dict[str, str]]:
    with _connect() as connection:
        rows = connection.execute(
            "SELECT role, content FROM voice_messages WHERE session_id = %s ORDER BY id DESC LIMIT %s",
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


def save_image(session_id: UUID, data_url: str) -> dict[str, object]:
    try:
        metadata, encoded = data_url.split(",", 1)
        mime_type = metadata.removeprefix("data:").removesuffix(";base64")
        if mime_type not in {"image/jpeg", "image/png", "image/webp"} or not metadata.endswith(";base64"):
            raise ValueError("Formato de imagem inválido.")
        image_bytes = base64.b64decode(encoded, validate=True)
    except (ValueError, binascii.Error) as error:
        raise ValueError("A imagem deve ser JPEG, PNG ou WebP em base64.") from error
    if not image_bytes or len(image_bytes) > 6_000_000:
        raise ValueError("A imagem excede o limite de 6 MB.")

    created_at = datetime.now(timezone.utc).isoformat()
    with _connect() as connection:
        row = connection.execute(
            "INSERT INTO voice_images (session_id, mime_type, image_data, created_at) "
            "VALUES (%s, %s, %s, %s) RETURNING id",
            (str(session_id), mime_type, image_bytes, created_at),
        ).fetchone()
    if row is None:
        raise DatabaseUnavailable("Não foi possível salvar a imagem.")
    return {"id": row["id"], "session_id": str(session_id), "mime_type": mime_type, "created_at": created_at}


def list_images(session_id: UUID, limit: int = 10) -> list[dict[str, object]]:
    with _connect() as connection:
        rows = connection.execute(
            "SELECT id, session_id, mime_type, image_data, created_at FROM voice_images "
            "WHERE session_id = %s ORDER BY id DESC LIMIT %s",
            (str(session_id), limit),
        ).fetchall()
    images = []
    for row in reversed(rows):
        data_url = f"data:{row['mime_type']};base64,{base64.b64encode(row['image_data']).decode('ascii')}"
        images.append({
            "id": row["id"],
            "session_id": row["session_id"],
            "mime_type": row["mime_type"],
            "created_at": row["created_at"],
            "image_data": data_url,
        })
    return images
