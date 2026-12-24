"""Persistência PostgreSQL das conversas ao vivo e imagens do NEXO."""

from __future__ import annotations

import base64
import binascii
import logging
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
    """CREATE TABLE IF NOT EXISTS voice_sessions (
        id TEXT PRIMARY KEY,
        language TEXT NOT NULL,
        started_at TEXT NOT NULL
    )""",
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
