from dataclasses import replace

import pytest

from app.config.env import Settings
from app.services.azure_speech_service import AudioChunk, AzureSpeechService, SpeechServiceError, build_ssml


def settings(**changes) -> Settings:
    base = Settings(
        ai_provider="azure_openai", ai_model="deployment", ai_max_output_tokens=800,
        azure_openai_api_key="fake", azure_openai_endpoint="https://example.openai.azure.com/openai/v1/",
        azure_openai_api_version="", azure_speech_key="fake", azure_speech_region="brazilsouth",
        azure_speech_voice="pt-BR-AntonioNeural", azure_speech_language="pt-BR",
        azure_speech_pitch="-15%", azure_speech_range="-40%", azure_speech_rate="-5%",
        port=3000, frontend_url="http://localhost:5173", azure_speech_enabled=True,
    )
    return replace(base, **changes)


def test_build_ssml_uses_robotic_preset_and_escapes_text():
    ssml = build_ssml('A < B & "seguro"', settings())
    assert 'name="pt-BR-AntonioNeural"' in ssml
    assert 'pitch="-20.6%"' in ssml and 'range="-61%"' in ssml and 'rate="-5%"' in ssml
    assert "A &lt; B &amp; &quot;seguro&quot;" in ssml


def test_roboticity_zero_preserves_configured_prosody():
    ssml = build_ssml("Olá", settings(azure_speech_roboticity=0))
    assert 'pitch="-15%"' in ssml
    assert 'range="-40%"' in ssml


def test_roboticity_rejects_values_outside_supported_range():
    with pytest.raises(SpeechServiceError) as caught:
        build_ssml("Olá", settings(azure_speech_roboticity=101))
    assert caught.value.code == "tts_invalid_roboticity"


@pytest.mark.asyncio
async def test_missing_credentials_does_not_call_azure():
    service = AzureSpeechService(settings=settings(azure_speech_key=""))
    with pytest.raises(SpeechServiceError, match="não está configurada") as caught:
        await service.synthesize("Olá")
    assert caught.value.code == "tts_not_configured"


@pytest.mark.asyncio
async def test_synthesis_runs_mock_outside_api(monkeypatch):
    service = AzureSpeechService(settings=settings())
    monkeypatch.setattr(service, "_synthesize_sync", lambda text: AudioChunk(text.encode()))
    result = await service.synthesize("Olá")
    assert result.data == b"Ol\xc3\xa1"


def test_cancelled_synthesis_uses_supported_sdk_api():
    class FakeResult:
        reason = "canceled"
        audio_data = b""

    class FakeFuture:
        def get(self):
            return FakeResult()

    class FakeSynthesizer:
        def __init__(self, **_):
            pass

        def speak_ssml_async(self, _):
            return FakeFuture()

    class FakeSpeechConfig:
        def __init__(self, **_):
            pass

        def set_speech_synthesis_output_format(self, _):
            pass

    class FakeCancellationDetails:
        def __init__(self, result):
            assert isinstance(result, FakeResult)
            self.reason = "error"

    class FakeSdk:
        SpeechConfig = FakeSpeechConfig
        SpeechSynthesizer = FakeSynthesizer
        SpeechSynthesisCancellationDetails = FakeCancellationDetails

        class ResultReason:
            SynthesizingAudioCompleted = "completed"
            Canceled = "canceled"

        class CancellationReason:
            Error = "error"

        class SpeechSynthesisOutputFormat:
            Audio24Khz48KBitRateMonoMp3 = "mp3"

    service = AzureSpeechService(settings=settings(), sdk=FakeSdk)

    with pytest.raises(SpeechServiceError) as caught:
        service._synthesize_sync("Olá")

    assert caught.value.code == "tts_azure_error"
