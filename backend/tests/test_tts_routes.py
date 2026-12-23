from fastapi.testclient import TestClient

from app.config.languages import select_live_voice
from app.main import app
from app.routes.tts_routes import get_speech_service
from app.services.azure_speech_service import AudioChunk, SpeechServiceError


class SuccessfulSpeech:
    async def synthesize(self, text):
        return AudioChunk(b"fake-mp3")


class MissingCredentialsSpeech:
    async def synthesize(self, text):
        raise SpeechServiceError("tts_not_configured", "A leitura em voz alta não está configurada.")


class FailingSpeech:
    async def synthesize(self, text):
        raise SpeechServiceError("tts_azure_error", "O Azure Speech recusou a geração do áudio.")


def test_tts_rejects_invalid_text():
    response = TestClient(app).post("/api/tts", json={"text": "   "})
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "invalid_request"


def test_health_exposes_tts_roboticity_without_credentials():
    response = TestClient(app).get("/api/health")
    assert response.status_code == 200
    assert 0 <= response.json()["ttsRoboticity"] <= 100


def test_realtime_21_uses_one_configured_voice_for_portuguese_and_english():
    assert select_live_voice("pt-BR", "ash", "gpt-realtime-2.1") == "ash"
    assert select_live_voice("en-US", "ash", "gpt-realtime-2.1") == "ash"


def test_realtime_21_falls_back_to_ash_for_legacy_voice_ids():
    assert select_live_voice("pt-BR", "tempo", "gpt-realtime-2.1") == "ash"


def test_tts_returns_encoded_audio_chunks():
    app.dependency_overrides[get_speech_service] = lambda: SuccessfulSpeech()
    try:
        response = TestClient(app).post("/api/tts", json={"text": "Olá."})
        assert response.status_code == 200
        assert response.json() == {"chunks": [{"contentType": "audio/mpeg", "data": "ZmFrZS1tcDM="}]}
    finally:
        app.dependency_overrides.clear()


def test_tts_reports_missing_credentials():
    app.dependency_overrides[get_speech_service] = lambda: MissingCredentialsSpeech()
    try:
        response = TestClient(app).post("/api/tts", json={"text": "Olá."})
        assert response.status_code == 503
        assert response.json()["error"]["code"] == "tts_not_configured"
    finally:
        app.dependency_overrides.clear()


def test_tts_reports_simulated_azure_error():
    app.dependency_overrides[get_speech_service] = lambda: FailingSpeech()
    try:
        response = TestClient(app).post("/api/tts", json={"text": "Olá."})
        assert response.status_code == 503
        assert response.json()["error"]["code"] == "tts_azure_error"
    finally:
        app.dependency_overrides.clear()
