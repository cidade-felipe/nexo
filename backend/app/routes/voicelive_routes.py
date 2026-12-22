"""Sinalização segura para sessões WebRTC do Azure Voice Live."""

import json
import logging
import ssl
from typing import Literal
from urllib.parse import urlencode
from uuid import UUID

import httpx
import truststore
from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import Response
from pydantic import BaseModel, Field

from app.config.env import get_settings
from app.config.personality import VOICE_LIVE_PROMPT
from app.services.voice_live_store import create_session, list_images, list_messages, list_sessions, save_image, save_message, session_context, session_exists

router = APIRouter(prefix="/api/voicelive", tags=["voicelive"])
LOGGER = logging.getLogger(__name__)
TLS_CONTEXT = truststore.SSLContext(ssl.PROTOCOL_TLS_CLIENT)
LANGUAGE_VOICES = {
    "pt-BR": "pt-BR-AntonioNeural",
    "en-US": "en-US-AvaNeural",
    "es-ES": "es-ES-ElviraNeural",
}


class SessionRequest(BaseModel):
    language: Literal["pt-BR", "en-US", "es-ES"] = "pt-BR"
    resume_session_id: UUID | None = None


class TranscriptRequest(BaseModel):
    role: Literal["user", "assistant"]
    source_item_id: str = Field(min_length=1, max_length=200)
    content: str = Field(min_length=1, max_length=12_000)


class ImageRequest(BaseModel):
    image_data: str = Field(min_length=32, max_length=8_000_000)


@router.post("/sessions", status_code=201)
async def start_session(payload: SessionRequest) -> dict[str, str]:
    if payload.resume_session_id and session_exists(payload.resume_session_id):
        return {"session_id": str(payload.resume_session_id)}
    return {"session_id": create_session(payload.language)}


@router.post("/sessions/{session_id}/messages", status_code=201)
async def save_transcript(session_id: UUID, payload: TranscriptRequest) -> dict[str, object]:
    return save_message(session_id, payload.role, payload.source_item_id, payload.content.strip())


@router.post("/sessions/{session_id}/images", status_code=201)
async def save_session_image(session_id: UUID, payload: ImageRequest) -> dict[str, object]:
    if not session_exists(session_id):
        raise HTTPException(status_code=404, detail="Conversa ao vivo não encontrada.")
    try:
        return save_image(session_id, payload.image_data)
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error


@router.get("/sessions/{session_id}/images")
async def session_images(session_id: UUID, limit: int = 10) -> dict[str, list[dict[str, object]]]:
    if not session_exists(session_id):
        raise HTTPException(status_code=404, detail="Conversa ao vivo não encontrada.")
    return {"images": list_images(session_id, max(1, min(limit, 20)))}


@router.get("/messages")
async def transcript_history(limit: int = 100) -> dict[str, list[dict[str, object]]]:
    return {"messages": list_messages(max(1, min(limit, 500)))}


@router.get("/sessions")
async def sessions(limit: int = 50) -> dict[str, list[dict[str, object]]]:
    return {"sessions": list_sessions(max(1, min(limit, 200)))}


@router.post("/offer", response_class=Response)
async def create_offer(request: Request) -> Response:
    settings = get_settings()
    if not settings.voicelive_configured:
        raise HTTPException(status_code=503, detail="O Voice Live não está configurado no servidor.")
    offer = (await request.body()).decode("utf-8", errors="strict").strip()
    if not offer or len(offer) > 200_000:
        raise HTTPException(status_code=422, detail="Oferta WebRTC inválida.")
    language = request.headers.get("x-nexo-language", "pt-BR")
    context_session = request.headers.get("x-nexo-context-session", "").strip()
    voice = LANGUAGE_VOICES.get(language, LANGUAGE_VOICES["pt-BR"])
    url = f"{settings.azure_voicelive_endpoint}/voice-live/realtime/calls?{urlencode({'api-version': settings.azure_voicelive_api_version, 'model': settings.azure_voicelive_model})}"
    try:
        async with httpx.AsyncClient(timeout=30, verify=TLS_CONTEXT) as client:
            instructions = f"{VOICE_LIVE_PROMPT}\nIdioma obrigatório desta sessão: {language}. Use uma única voz e não alterne idiomas durante a resposta."
            if context_session:
                try:
                    context = session_context(UUID(context_session))
                except ValueError:
                    context = []
                if context:
                    history = "\n".join(f"{'Usuário' if item['role'] == 'user' else 'NEXO'}: {item['content']}" for item in context)
                    instructions += f"\n\nContexto anterior desta conversa, carregado do histórico salvo. Use-o para manter continuidade e não o repita sem necessidade:\n{history}"
            session = {
                "modalities": ["text", "audio"],
                "input_audio_transcription": {"model": "gpt-realtime-whisper"},
                "voice": {"type": "azure-standard", "name": voice, "rate":"1.08"},
                "instructions": instructions,
                "turn_detection": {"type": "azure_semantic_vad", "silence_duration_ms": 400},
                "input_audio_noise_reduction": {"type": "azure_deep_noise_suppression"},
                "input_audio_echo_cancellation": {"type": "server_echo_cancellation"},
            }
            result = await client.post(
                url,
                files={"sdp": (None, offer, "application/sdp"), "session": (None, json.dumps(session), "application/json")},
                headers={"api-key": settings.azure_voicelive_api_key, "Accept": "application/sdp"},
            )
    except httpx.HTTPError as error:
        raise HTTPException(status_code=502, detail="Não foi possível conectar ao Voice Live.") from error
    if result.status_code not in (200, 201):
        detail = result.text[:500].replace(settings.azure_voicelive_api_key, "[redacted]")
        LOGGER.warning("Voice Live recusou a oferta: status=%s body=%s", result.status_code, detail)
        raise HTTPException(status_code=502, detail="O Voice Live recusou a sessão WebRTC.")
    return Response(content=result.content, media_type="application/sdp")
