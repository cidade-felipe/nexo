"""Aplicação FastAPI do NEXO."""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config.env import get_settings
from app.middleware.error_handler import register_error_handlers
from app.middleware.origin_check import OriginCheckMiddleware
from app.middleware.request_size_limit import RequestBodyLimitMiddleware
from app.routes.chat_routes import router as chat_router
from app.routes.image_routes import router as image_router
from app.routes.memory_routes import router as memory_router
from app.routes.tts_routes import router as tts_router
from app.routes.video_routes import router as video_router
from app.routes.voicelive_routes import router as voicelive_router


def create_app() -> FastAPI:
    settings = get_settings()
    application = FastAPI(title="NEXO API", version="0.1.0")
    application.add_middleware(RequestBodyLimitMiddleware)
    application.add_middleware(OriginCheckMiddleware, allowed_origins=[settings.frontend_url])
    application.add_middleware(
        CORSMiddleware,
        allow_origins=[settings.frontend_url],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    application.include_router(chat_router)
    application.include_router(image_router)
    application.include_router(memory_router)
    application.include_router(video_router)
    application.include_router(tts_router)
    application.include_router(voicelive_router)
    register_error_handlers(application)

    @application.get("/api/health", tags=["system"])
    async def health() -> dict[str, object]:
        return {
            "status": "ok",
            "aiConfigured": settings.ai_configured,
            "ttsConfigured": settings.tts_configured,
            "ttsRoboticity": settings.azure_speech_roboticity,
            "voiceLiveConfigured": settings.voicelive_configured,
            "voiceLiveModel": settings.azure_voicelive_model,
            "videoConfigured": settings.video_generation_configured,
            "databaseConfigured": settings.database_configured,
        }

    return application


app = create_app()
