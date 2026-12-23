"""Sinalização segura para sessões WebRTC do Azure Voice Live."""

import logging
import ssl
from typing import Literal
from urllib.parse import urlparse
from uuid import UUID

import httpx
import truststore
from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import Response
from pydantic import BaseModel, Field

from app.config.env import get_settings
from app.config.languages import SUPPORTED_LANGUAGES, select_live_voice
from app.config.personality import VOICE_LIVE_PROMPT
from app.services.voice_live_store import create_session, list_images, list_messages, list_sessions, save_image, save_message, session_context, session_exists

router = APIRouter(prefix="/api/voicelive", tags=["voicelive"])
LOGGER = logging.getLogger(__name__)
TLS_CONTEXT = truststore.SSLContext(ssl.PROTOCOL_TLS_CLIENT)

class SessionRequest(BaseModel):
    language: Literal["pt-BR", "en-US", "es-ES", "fr-FR", "de-DE", "ja-JP", "zh-CN", "ko-KR", "tr-TR", "ar-EG"] = "pt-BR"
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
    # Preserve o SDP byte a byte, incluindo o CRLF final exigido por alguns
    # parsers; strip() aqui provoca invalid_offer/EOF no serviço Live.
    offer = (await request.body()).decode("utf-8", errors="strict")
    if not offer.strip() or len(offer) > 200_000 or not offer.lstrip().startswith("v=0") or "m=audio" not in offer:
        raise HTTPException(status_code=422, detail="Oferta WebRTC inválida.")
    language = request.headers.get("x-nexo-language", "pt-BR")
    if language not in SUPPORTED_LANGUAGES:
        language = "pt-BR"
    context_session = request.headers.get("x-nexo-context-session", "").strip()
    endpoint = urlparse(settings.azure_voicelive_endpoint)
    if endpoint.scheme != "https" or not endpoint.hostname:
        raise HTTPException(status_code=503, detail="Configure AZURE_VOICELIVE_ENDPOINT com o endpoint HTTPS da conta de voz.")
    endpoint_host = endpoint.hostname.lower()
    foundry_suffix = ".services.ai.azure.com"
    if endpoint_host.endswith(foundry_suffix):
        # Mantém o mesmo recurso Foundry e a mesma chave, usando o alias
        # Azure OpenAI do recurso para a rota Live WebRTC.
        resource_name = endpoint_host.removesuffix(foundry_suffix)
        openai_host = f"{resource_name}.openai.azure.com"
    elif endpoint_host.endswith(".openai.azure.com"):
        openai_host = endpoint_host
    else:
        raise HTTPException(
            status_code=503,
            detail="AZURE_VOICELIVE_ENDPOINT deve ser o endpoint do recurso Foundry (*.services.ai.azure.com) ou Azure OpenAI (*.openai.azure.com).",
        )
    # GPT-Live 1.x usa a API Live v1 do Azure OpenAI, separada da rota
    # Voice Live Realtime usada pelos modelos anteriores.
    url = f"{endpoint.scheme}://{openai_host}/openai/v1/live/sessions"
    try:
        async with httpx.AsyncClient(timeout=30, verify=TLS_CONTEXT) as client:
            language_name = SUPPORTED_LANGUAGES[language]
            instructions = f"{VOICE_LIVE_PROMPT}\nIdioma da interface: {language_name}. Use isso apenas como contexto auxiliar; identifique o idioma falado pelo usuário e responda nele."
            if context_session:
                try:
                    context = session_context(UUID(context_session))
                except ValueError:
                    context = []
                if context:
                    history = "\n".join(f"{'Usuário' if item['role'] == 'user' else 'NEXO'}: {item['content']}" for item in context)
                    instructions += f"\n\nContexto anterior desta conversa, carregado do histórico salvo. Use-o para manter continuidade e não o repita sem necessidade:\n{history}"
            result = await client.post(
                url,
                json={
                    "session": {
                        "model": settings.azure_voicelive_model,
                        "instructions": instructions,
                        "audio": {"output": {"voice": select_live_voice(language, settings.azure_voicelive_voice, settings.azure_voicelive_model)}},
                        "delegation": {"type": "client"},
                    },
                    "transport": {"type": "webrtc", "sdp": offer},
                },
                headers={"api-key": settings.azure_voicelive_api_key, "Accept": "application/json"},
            )
    except httpx.HTTPError as error:
        raise HTTPException(status_code=502, detail="Não foi possível conectar ao Voice Live.") from error
    if result.status_code not in (200, 201):
        detail = result.text[:500].replace(settings.azure_voicelive_api_key, "[redacted]")
        LOGGER.warning(
            "GPT-Live recusou a oferta: status=%s host=%s sdp_chars=%s audio=%s video=%s data=%s body=%s",
            result.status_code,
            openai_host,
            len(offer),
            "m=audio" in offer,
            "m=video" in offer,
            "m=application" in offer,
            detail,
        )
        if result.status_code == 404:
            raise HTTPException(
                status_code=502,
                detail="A rota GPT-Live não foi encontrada neste recurso Azure OpenAI. Confirme o endpoint do recurso e se o deployment GPT-Live está disponível nele.",
            )
        raise HTTPException(status_code=502, detail="O Voice Live recusou a sessão WebRTC.")
    try:
        answer = result.json()["transport"]["sdp"]
    except (ValueError, KeyError, TypeError) as error:
        LOGGER.warning("GPT-Live retornou uma resposta sem SDP de transporte.")
        raise HTTPException(status_code=502, detail="O GPT-Live retornou uma resposta inválida.") from error
    return Response(content=answer, media_type="application/sdp")
