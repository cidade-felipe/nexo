"""Aplicação FastAPI do NEXO."""

import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config.env import get_settings
from app.middleware.error_handler import register_error_handlers
from app.routes.chat_routes import router as chat_router
from app.routes.computer_routes import router as computer_router
from app.routes.tts_routes import router as tts_router
from app.routes.voicelive_routes import router as voicelive_router
from app.services.ai_client import AIClient
try:
    from nexo_freefall.nexo_endpoint import create_freefall_router
except ImportError:  # integração opcional quando o pacote não estiver instalado
    create_freefall_router = None


def create_app() -> FastAPI:
    settings = get_settings()
    application = FastAPI(title="NEXO API", version="0.1.0")
    application.add_middleware(
        CORSMiddleware,
        allow_origins=[settings.frontend_url],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    application.include_router(chat_router)
    application.include_router(computer_router)
    application.include_router(tts_router)
    application.include_router(voicelive_router)
    integration_token = os.getenv("NEXO_API_TOKEN", "").strip()
    if integration_token and create_freefall_router:
        application.include_router(create_freefall_router(lambda: AIClient(), api_token=integration_token))
    register_error_handlers(application)

    @application.get("/api/health", tags=["system"])
    async def health() -> dict[str, object]:
        return {"status": "ok", "aiConfigured": settings.ai_configured, "ttsConfigured": settings.tts_configured, "voiceLiveConfigured": settings.voicelive_configured}

    return application


app = create_app()
