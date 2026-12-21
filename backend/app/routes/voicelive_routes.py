"""Sinalização segura para sessões WebRTC do Azure Voice Live."""

import json
import logging
import ssl
from urllib.parse import urlencode

import httpx
import truststore
from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import Response

from app.config.env import get_settings

router = APIRouter(prefix="/api/voicelive", tags=["voicelive"])
LOGGER = logging.getLogger(__name__)
TLS_CONTEXT = truststore.SSLContext(ssl.PROTOCOL_TLS_CLIENT)


@router.post("/offer", response_class=Response)
async def create_offer(request: Request) -> Response:
    settings = get_settings()
    if not settings.voicelive_configured:
        raise HTTPException(status_code=503, detail="O Voice Live não está configurado no servidor.")
    offer = (await request.body()).decode("utf-8", errors="strict").strip()
    if not offer or len(offer) > 200_000:
        raise HTTPException(status_code=422, detail="Oferta WebRTC inválida.")
    url = f"{settings.azure_voicelive_endpoint}/voice-live/realtime/calls?{urlencode({'api-version': settings.azure_voicelive_api_version, 'model': settings.azure_voicelive_model})}"
    try:
        async with httpx.AsyncClient(timeout=30, verify=TLS_CONTEXT) as client:
            session = {
                "modalities": ["text", "audio"],
                "voice": {"type": "azure-standard", "name": settings.azure_voicelive_voice, "prefer_locales": ["en-US", "pt-BR"]},
                "instructions": "Você é o NEXO, um assistente digital brasileiro. Responda principalmente em português do Brasil, de forma natural, clara e objetiva. Use uma única voz. Preserve a pronúncia original de termos técnicos, nomes próprios, comandos e palavras em inglês; não leia automaticamente palavras inglesas com sotaque brasileiro.",
                "turn_detection": {"type": "azure_semantic_vad", "silence_duration_ms": 600},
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
