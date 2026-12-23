from types import SimpleNamespace

from fastapi.testclient import TestClient

from app.config.languages import select_live_voice
from app.main import app
from app.routes.tts_routes import get_speech_service
from app.routes import voicelive_routes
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


def test_realtime_21_uses_ephemeral_secret_for_sdp_exchange(monkeypatch):
    offer = "v=0\r\no=- 1 1 IN IP4 127.0.0.1\r\ns=-\r\nt=0 0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\n"
    answer = "v=0\r\no=- 2 2 IN IP4 127.0.0.1\r\ns=-\r\nt=0 0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\n"
    settings = SimpleNamespace(
        voicelive_configured=True,
        azure_voicelive_endpoint="https://resource.openai.azure.com",
        azure_voicelive_api_key="test-key",
        azure_voicelive_model="gpt-realtime-2.1",
        azure_voicelive_voice="ash",
    )
    captured = []

    class FakeResponse:
        def __init__(self, status_code, text="", payload=None):
            self.status_code = status_code
            self.text = text
            self._payload = payload

        def json(self):
            return self._payload

    class FakeClient:
        async def __aenter__(self):
            return self

        async def __aexit__(self, *_):
            return None

        async def post(self, url, **kwargs):
            captured.append((url, kwargs))
            if url.endswith("/client_secrets"):
                return FakeResponse(200, payload={"value": "ephemeral-test-token"})
            return FakeResponse(201, text=answer)

    monkeypatch.setattr(voicelive_routes, "get_settings", lambda: settings)
    monkeypatch.setattr(voicelive_routes.httpx, "AsyncClient", lambda **_: FakeClient())
    response = TestClient(app).post(
        "/api/voicelive/offer",
        content=offer,
        headers={"content-type": "application/sdp", "x-nexo-language": "pt-BR"},
    )

    assert response.status_code == 200
    assert response.text == answer
    assert len(captured) == 2
    secret_url, secret_request = captured[0]
    assert secret_url.endswith("/openai/v1/realtime/client_secrets")
    assert secret_request["headers"]["api-key"] == "test-key"
    session = secret_request["json"]["session"]
    assert session["type"] == "realtime"
    assert session["model"] == "gpt-realtime-2.1"
    assert session["audio"]["output"]["voice"] == "ash"
    calls_url, calls_request = captured[1]
    assert calls_url.endswith("/openai/v1/realtime/calls")
    assert calls_request["content"] == offer.encode("utf-8")
    assert calls_request["headers"]["Content-Type"] == "application/sdp"
    assert calls_request["headers"]["Authorization"] == "Bearer ephemeral-test-token"
    assert "api-key" not in calls_request["headers"]


def test_gpt_live_uses_live_sessions_endpoint(monkeypatch):
    offer = "v=0\r\no=- 1 1 IN IP4 127.0.0.1\r\ns=-\r\nt=0 0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\n"
    answer = "v=0\r\no=- 2 2 IN IP4 127.0.0.1\r\ns=-\r\nt=0 0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\n"
    settings = SimpleNamespace(
        voicelive_configured=True,
        azure_voicelive_endpoint="https://resource.openai.azure.com",
        azure_voicelive_api_key="test-key",
        azure_voicelive_model="gpt-live-1.2",
        azure_voicelive_voice="ash",
    )
    captured = {}

    class FakeResponse:
        status_code = 201

        def json(self):
            return {"transport": {"sdp": answer}}

    class FakeClient:
        async def __aenter__(self):
            return self

        async def __aexit__(self, *_):
            return None

        async def post(self, url, **kwargs):
            captured["url"] = url
            captured.update(kwargs)
            return FakeResponse()

    monkeypatch.setattr(voicelive_routes, "get_settings", lambda: settings)
    monkeypatch.setattr(voicelive_routes.httpx, "AsyncClient", lambda **_: FakeClient())
    response = TestClient(app).post(
        "/api/voicelive/offer",
        content=offer,
        headers={"content-type": "application/sdp", "x-nexo-language": "pt-BR"},
    )

    assert response.status_code == 200
    assert response.text == answer
    assert captured["url"].endswith("/openai/v1/live/sessions")
    assert captured["headers"]["api-key"] == "test-key"
    assert captured["json"]["session"]["model"] == "gpt-live-1.2"
    assert captured["json"]["transport"]["sdp"] == offer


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
