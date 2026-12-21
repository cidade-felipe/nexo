"""Sinalização segura para sessões WebRTC do Azure Voice Live."""

from urllib.parse import urlencode

import httpx
from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import Response

from app.config.env import get_settings

router = APIRouter(prefix="/api/voicelive", tags=["voicelive"])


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
        async with httpx.AsyncClient(timeout=30) as client:
            result = await client.post(url, content=offer, headers={"api-key": settings.azure_voicelive_api_key, "Content-Type": "application/sdp", "Accept": "application/sdp"})
    except httpx.HTTPError as error:
        raise HTTPException(status_code=502, detail="Não foi possível conectar ao Voice Live.") from error
    if result.status_code not in (200, 201):
        raise HTTPException(status_code=502, detail="O Voice Live recusou a sessão WebRTC.")
    return Response(content=result.content, media_type="application/sdp")
