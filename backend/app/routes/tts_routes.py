"""Rota interna de síntese de fala."""

from __future__ import annotations

import base64

from fastapi import APIRouter, Depends
from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.config.languages import SUPPORTED_LANGUAGES
from app.services.azure_speech_service import AzureSpeechService
from app.services.speech_text_service import split_text

router = APIRouter(prefix="/api", tags=["tts"])


class TTSRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    text: str = Field(min_length=1, max_length=20_000)
    language: str = "pt-BR"

    @field_validator("text")
    @classmethod
    def text_must_not_be_blank(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("O texto não pode estar vazio.")
        return value

    @field_validator("language")
    @classmethod
    def language_must_be_supported(cls, value: str) -> str:
        if value not in SUPPORTED_LANGUAGES:
            raise ValueError("O idioma selecionado não é compatível.")
        return value


def get_speech_service() -> AzureSpeechService:
    return AzureSpeechService()


@router.post("/tts")
async def synthesize_speech(
    request: TTSRequest,
    service: AzureSpeechService = Depends(get_speech_service),
) -> dict[str, object]:
    chunks = split_text(request.text)
    if not chunks:
        return {"chunks": []}
    audio_chunks = []
    for chunk in chunks:
        audio = (
            await service.synthesize(chunk)
            if request.language == "pt-BR"
            else await service.synthesize(chunk, request.language)
        )
        audio_chunks.append(
            {"contentType": audio.content_type, "data": base64.b64encode(audio.data).decode("ascii")}
        )
    return {"chunks": audio_chunks}
