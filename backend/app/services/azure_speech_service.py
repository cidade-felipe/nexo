"""Integração exclusiva com Azure Speech Text-to-Speech."""

from __future__ import annotations

import asyncio
import html
import re
from dataclasses import dataclass
from typing import Any

import azure.cognitiveservices.speech as speechsdk

from app.config.languages import AZURE_SPEECH_VOICES
from app.config.env import PROSODY_PATTERN, Settings, get_settings

VOICE_PATTERN = re.compile(r"^[A-Za-z]{2,3}-[A-Za-z]{2,4}-[A-Za-z0-9:]+$")
LANGUAGE_PATTERN = re.compile(r"^[a-z]{2,3}-[A-Z]{2}$")


class SpeechServiceError(Exception):
    def __init__(self, code: str, message: str, status_code: int = 503) -> None:
        super().__init__(message)
        self.code, self.message, self.status_code = code, message, status_code


@dataclass(frozen=True, slots=True)
class AudioChunk:
    data: bytes
    content_type: str = "audio/mpeg"


def build_ssml(text: str, settings: Settings, language: str | None = None) -> str:
    selected_language = language or settings.azure_speech_language
    selected_voice = settings.azure_speech_voice if selected_language == "pt-BR" else AZURE_SPEECH_VOICES.get(selected_language, settings.azure_speech_voice)
    if not VOICE_PATTERN.fullmatch(selected_voice):
        raise SpeechServiceError("tts_invalid_voice", "A voz configurada não é válida.", 500)
    if not LANGUAGE_PATTERN.fullmatch(selected_language):
        raise SpeechServiceError("tts_invalid_language", "O idioma configurado não é válido.", 500)
    values = (settings.azure_speech_pitch, settings.azure_speech_range, settings.azure_speech_rate)
    if not all(PROSODY_PATTERN.fullmatch(value) for value in values):
        raise SpeechServiceError("tts_invalid_prosody", "A prosódia configurada não é válida.", 500)
    if not 0 <= settings.azure_speech_roboticity <= 100:
        raise SpeechServiceError("tts_invalid_roboticity", "A intensidade robótica configurada não é válida.", 500)
    # A prosódia continua ajustável pelas variáveis existentes. A intensidade
    # acrescenta até 8 pontos de pitch e 30 pontos de redução da faixa tonal.
    # Isso mantém o preset natural em 0 e deixa a fala mais uniforme em 100.
    pitch = _apply_roboticity(settings.azure_speech_pitch, settings.azure_speech_roboticity, 8)
    pitch_range = _apply_roboticity(settings.azure_speech_range, settings.azure_speech_roboticity, 30)
    escaped = html.escape(text, quote=True)
    return (
        f'<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" '
        f'xml:lang="{selected_language}">'
        f'<voice name="{selected_voice}">'
        f'<prosody pitch="{pitch}" range="{pitch_range}" '
        f'rate="{settings.azure_speech_rate}">{escaped}</prosody></voice></speak>'
    )


def _apply_roboticity(value: str, intensity: int, maximum_reduction: int) -> str:
    base = float(value[:-1])
    adjusted = base - maximum_reduction * intensity / 100
    return f"{adjusted:g}%"


class AzureSpeechService:
    def __init__(self, settings: Settings | None = None, sdk: Any = speechsdk) -> None:
        self.settings = settings or get_settings()
        self.sdk = sdk

    async def synthesize(self, text: str, language: str = "pt-BR") -> AudioChunk:
        if not self.settings.tts_configured:
            raise SpeechServiceError("tts_not_configured", "A leitura em voz alta não está configurada.")
        try:
            return await asyncio.wait_for(
                asyncio.to_thread(self._synthesize_sync, text, language) if language != "pt-BR" else asyncio.to_thread(self._synthesize_sync, text),
                timeout=self.settings.speech_timeout_seconds,
            )
        except TimeoutError as error:
            raise SpeechServiceError("tts_timeout", "A geração do áudio demorou demais.", 504) from error
        except SpeechServiceError:
            raise
        except Exception as error:
            raise SpeechServiceError("tts_unavailable", "Não foi possível gerar o áudio agora.") from error

    def _synthesize_sync(self, text: str, language: str | None = None) -> AudioChunk:
        config = self.sdk.SpeechConfig(
            subscription=self.settings.azure_speech_key,
            region=self.settings.azure_speech_region,
        )
        config.set_speech_synthesis_output_format(
            self.sdk.SpeechSynthesisOutputFormat.Audio24Khz48KBitRateMonoMp3
        )
        synthesizer = self.sdk.SpeechSynthesizer(speech_config=config, audio_config=None)
        result = synthesizer.speak_ssml_async(build_ssml(text, self.settings, language)).get()
        if result.reason == self.sdk.ResultReason.SynthesizingAudioCompleted and result.audio_data:
            return AudioChunk(bytes(result.audio_data))
        if result.reason == self.sdk.ResultReason.Canceled:
            # A API atual do SDK recebe o resultado no construtor. O método
            # ``from_result`` existe em outros tipos de cancelamento do SDK,
            # mas não em ``SpeechSynthesisCancellationDetails``.
            details = self.sdk.SpeechSynthesisCancellationDetails(result)
            if details.reason == self.sdk.CancellationReason.Error:
                raise SpeechServiceError("tts_azure_error", "O Azure Speech recusou a geração do áudio.")
        raise SpeechServiceError("tts_empty_audio", "O serviço não retornou áudio.")
