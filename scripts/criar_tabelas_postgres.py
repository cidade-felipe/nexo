#!/usr/bin/env python3
"""Cria as tabelas de conversas no PostgreSQL configurado no .env da raiz.

Execute na raiz do projeto com:
    python scripts/criar_tabelas_postgres.py
"""

from __future__ import annotations

import sys
from pathlib import Path


PROJECT_ROOT = Path(__file__).resolve().parents[1]
BACKEND_DIR = PROJECT_ROOT / "backend"
sys.path.insert(0, str(BACKEND_DIR))

from app.services.voice_live_store import (  # noqa: E402
    DatabaseNotConfigured,
    DatabaseUnavailable,
    _connect,
)


def main() -> int:
    try:
        # _connect aplica o mesmo schema usado pelo backend, com CREATE TABLE
        # IF NOT EXISTS, sem apagar ou alterar registros existentes.
        with _connect():
            pass
    except DatabaseNotConfigured:
        print(
            "Configure DATABASE_HOST, DATABASE_NAME e DATABASE_USER "
            "(ou DATABASE_URL) no .env da raiz."
        )
        return 1
    except DatabaseUnavailable:
        print(
            "Não foi possível conectar ao PostgreSQL ou criar as tabelas. "
            "Confira as configurações do .env e se o banco está acessível."
        )
        return 1

    print("Tabelas de conversas criadas ou já existentes no PostgreSQL.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
