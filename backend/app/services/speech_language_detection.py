"""Detecção do idioma da primeira fala da conversa ao vivo."""

from __future__ import annotations

import asyncio
import io
import threading
import wave

import azure.cognitiveservices.speech as speechsdk

from app.config.env import Settings, get_settings
from app.config.languages import SUPPORTED_LANGUAGES


class SpeechLanguageDetectionError(Exception):
    pass


class SpeechLanguageDetector:
    def __init__(self, settings: Settings | None = None) -> None:
        self.settings = settings or get_settings()

    async def detect(self, wav_audio: bytes) -> str | None:
        if not self.settings.speech_recognition_configured:
            raise SpeechLanguageDetectionError("A detecção de idioma do Azure Speech não está configurada.")
        if len(wav_audio) < 44 or len(wav_audio) > 5_000_000 or wav_audio[:4] != b"RIFF" or wav_audio[8:12] != b"WAVE":
            raise ValueError("O áudio precisa ser um arquivo WAV válido de até 5 MB.")
        try:
            with wave.open(io.BytesIO(wav_audio), "rb") as wav_file:
                if wav_file.getparams()[:4] != (1, 2, 16_000, wav_file.getnframes()):
                    raise ValueError("O áudio precisa estar em PCM mono de 16 kHz.")
                pcm_audio = wav_file.readframes(wav_file.getnframes())
        except (wave.Error, EOFError) as error:
            raise ValueError("O áudio precisa ser um arquivo WAV PCM válido.") from error
        try:
            return await asyncio.to_thread(self._detect_sync, pcm_audio)
        except Exception as error:
            raise SpeechLanguageDetectionError("O Azure Speech não conseguiu detectar o idioma desta fala.") from error

    def _detect_sync(self, pcm_audio: bytes) -> str | None:
        settings = self.settings
        endpoint = f"wss://{settings.azure_speech_region}.stt.speech.microsoft.com/speech/universal/v2"
        speech_config = speechsdk.SpeechConfig(subscription=settings.azure_speech_key, endpoint=endpoint)
        speech_config.set_property(
            property_id=speechsdk.PropertyId.SpeechServiceConnection_LanguageIdMode,
            value="Continuous",
        )
        language_config = speechsdk.languageconfig.AutoDetectSourceLanguageConfig(
            languages=list(SUPPORTED_LANGUAGES)
        )

        completed = threading.Event()
        detected: list[str] = []
        recognizer = None
        audio_stream_closed = False
        audio_stream = speechsdk.audio.PushAudioInputStream(
            stream_format=speechsdk.audio.AudioStreamFormat(
                samples_per_second=16_000,
                bits_per_sample=16,
                channels=1,
            )
        )
        try:
            audio_config = speechsdk.audio.AudioConfig(stream=audio_stream)
            recognizer = speechsdk.SourceLanguageRecognizer(
                speech_config=speech_config,
                audio_config=audio_config,
                auto_detect_source_language_config=language_config,
            )

            def on_recognized(event: object) -> None:
                result = getattr(event, "result", None)
                if result is None or result.reason != speechsdk.ResultReason.RecognizedSpeech:
                    return
                language_result = speechsdk.AutoDetectSourceLanguageResult(result)
                if language_result.language in SUPPORTED_LANGUAGES:
                    detected.append(language_result.language)
                completed.set()

            recognizer.recognized.connect(on_recognized)
            recognizer.session_stopped.connect(lambda _event: completed.set())
            recognizer.canceled.connect(lambda _event: completed.set())
            recognizer.start_continuous_recognition_async().get()
            audio_stream.write(pcm_audio)
            audio_stream.close()
            audio_stream_closed = True
            completed.wait(timeout=10)
            recognizer.stop_continuous_recognition_async().get()
            return detected[0] if detected else None
        finally:
            if not audio_stream_closed:
                audio_stream.close()
            if recognizer is not None:
                try:
                    recognizer.stop_continuous_recognition_async().get()
                except Exception:
                    pass
