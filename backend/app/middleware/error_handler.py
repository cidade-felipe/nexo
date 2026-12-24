"""Tratadores de erro seguros e consistentes."""

import psycopg
from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from app.services.ai_client import AIServiceError
from app.services.azure_speech_service import SpeechServiceError
from app.services.voice_live_store import DatabaseNotConfigured, DatabaseUnavailable


def _error(code: str, message: str, status: int) -> JSONResponse:
    return JSONResponse(status_code=status, content={"error": {"code": code, "message": message}})


def register_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(RequestValidationError)
    async def validation_handler(_: Request, __: RequestValidationError) -> JSONResponse:
        return _error("invalid_request", "Os dados enviados são inválidos.", 422)

    @app.exception_handler(SpeechServiceError)
    async def speech_handler(_: Request, error: SpeechServiceError) -> JSONResponse:
        return _error(error.code, error.message, error.status_code)

    @app.exception_handler(AIServiceError)
    async def ai_handler(_: Request, error: AIServiceError) -> JSONResponse:
        return _error(error.code, error.message, error.status_code)

    @app.exception_handler(DatabaseNotConfigured)
    async def database_not_configured_handler(_: Request, __: DatabaseNotConfigured) -> JSONResponse:
        return _error("database_not_configured", "Configure a conexão PostgreSQL no .env da raiz do projeto.", 503)

    @app.exception_handler(DatabaseUnavailable)
    async def database_unavailable_handler(_: Request, __: DatabaseUnavailable) -> JSONResponse:
        return _error("database_unavailable", "O banco PostgreSQL está indisponível.", 503)

    @app.exception_handler(psycopg.Error)
    async def postgres_handler(_: Request, __: psycopg.Error) -> JSONResponse:
        return _error("database_unavailable", "O banco PostgreSQL está indisponível.", 503)

    @app.exception_handler(Exception)
    async def unexpected_handler(_: Request, __: Exception) -> JSONResponse:
        return _error("internal_error", "Ocorreu um erro interno inesperado.", 500)
