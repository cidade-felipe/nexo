from dataclasses import replace
import pytest
import httpx
from fastapi.testclient import TestClient

from app.config.env import Settings, _normalize_foundry_resource_endpoint
from app.main import app
from app.routes.video_routes import get_video_generation_service
from app.services.ai_client import AIServiceError
from app.services.video_generation_service import VideoGenerationService


def settings(**changes) -> Settings:
    base = Settings(
        ai_provider="azure_openai", ai_model="chat-deployment", ai_max_output_tokens=800,
        azure_openai_api_key="chat-key", azure_openai_endpoint="https://chat.example/openai/v1/",
        azure_openai_api_version="", azure_speech_key="", azure_speech_region="",
        azure_speech_voice="pt-BR-AntonioNeural", azure_speech_language="pt-BR",
        azure_speech_pitch="-15%", azure_speech_range="-40%", azure_speech_rate="-5%",
        port=3000, frontend_url="http://localhost:5173",
        azure_fal_video_api_key="video-key",
        azure_fal_video_endpoint="https://foundry.example",
        azure_fal_video_model="video-deployment",
    )
    return replace(base, **changes)


def test_foundry_video_endpoint_must_use_services_ai_azure_host():
    assert _normalize_foundry_resource_endpoint("https://example.services.ai.azure.com/api") == "https://example.services.ai.azure.com"
    with pytest.raises(ValueError, match="services.ai.azure.com"):
        _normalize_foundry_resource_endpoint("https://example.openai.azure.com")


class FakeResponse:
    def __init__(self, payload=None, content=b"", status_code=200, headers=None):
        self.payload = payload or {}
        self.content = content
        self.status_code = status_code
        self.headers = headers or {}

    def raise_for_status(self):
        return None

    def json(self):
        return self.payload


class FakeHttpClient:
    def __init__(self, video_url="https://fal.media/video.mp4"):
        self.calls = []
        self.video_url = video_url

    async def post(self, url, **kwargs):
        self.calls.append(("post", url, kwargs))
        return FakeResponse({"request_id": "request-123"})

    async def get(self, url, **kwargs):
        self.calls.append(("get", url, kwargs))
        if url.endswith("/status"):
            return FakeResponse({"status": "COMPLETED"})
        if url.endswith("request-123"):
            return FakeResponse({"video": {"url": self.video_url}})
        return FakeResponse(content=b"mp4-bytes")


@pytest.mark.asyncio
async def test_video_generation_sends_prompt_image_and_audio_settings(monkeypatch):
    async def no_wait(_seconds):
        return None

    monkeypatch.setattr("app.services.video_generation_service.asyncio.sleep", no_wait)
    client = FakeHttpClient()
    service = VideoGenerationService(settings(), client)
    image_data = "data:image/png;base64,aW1hZ2U="

    result = await service.generate("Um robô acena", image_data)

    assert result == b"mp4-bytes"
    method, url, call = client.calls[0]
    assert method == "post"
    assert url.endswith("/image-to-video/pro")
    assert call["headers"]["api-key"] == "video-key"
    assert call["json"]["model"] == "video-deployment"
    assert call["json"]["image_url"] == image_data
    assert call["json"]["generate_audio"] is True
    assert call["json"]["resolution"] == "720p"
    assert call["json"]["duration"] == 6
    assert isinstance(call["json"]["duration"], int)
    assert call["json"]["aspect_ratio"] == "auto"
    assert client.calls[-1][2]["headers"] is None


@pytest.mark.asyncio
async def test_text_to_video_uses_text_route_and_requires_credentials(monkeypatch):
    async def no_wait(_seconds):
        return None

    monkeypatch.setattr("app.services.video_generation_service.asyncio.sleep", no_wait)
    client = FakeHttpClient()
    service = VideoGenerationService(settings(), client)
    assert await service.generate("Um robô") == b"mp4-bytes"
    assert client.calls[0][1].endswith("/text-to-video/pro")
    assert client.calls[0][2]["json"]["aspect_ratio"] == "16:9"
    assert client.calls[0][2]["json"]["duration"] == 6


@pytest.mark.asyncio
async def test_foundry_asset_download_keeps_api_key_on_same_host():
    client = FakeHttpClient("https://foundry.example/providers/falai/v1/assets/video-id/file-id")
    service = VideoGenerationService(settings(), client)

    result = await service.generate("Um robô")

    assert result == b"mp4-bytes"
    download_call = client.calls[-1]
    assert download_call[0] == "get"
    assert download_call[2]["headers"] == {"api-key": "video-key"}


@pytest.mark.asyncio
async def test_foundry_asset_redirect_does_not_forward_key_to_external_host():
    class RedirectingHttpClient(FakeHttpClient):
        async def get(self, url, **kwargs):
            self.calls.append(("get", url, kwargs))
            if "/assets/" in url:
                return FakeResponse(status_code=302, headers={"location": "https://cdn.example/video.mp4"})
            if url.endswith("/status"):
                return FakeResponse({"status": "COMPLETED"})
            if url.endswith("request-123"):
                return FakeResponse({"video": {"url": "https://foundry.example/providers/falai/v1/assets/video-id/file-id"}})
            return FakeResponse(content=b"mp4-bytes")

    client = RedirectingHttpClient()
    result = await VideoGenerationService(settings(), client).generate("Um robô")

    assert result == b"mp4-bytes"
    assert client.calls[-2][2]["headers"] == {"api-key": "video-key"}
    assert client.calls[-1][2]["headers"] is None


@pytest.mark.asyncio
async def test_video_status_polling_allows_up_to_ten_minutes(monkeypatch):
    async def no_wait(_seconds):
        return None

    class PendingClient:
        def __init__(self):
            self.polls = 0

        async def get(self, url, **kwargs):
            self.polls += 1
            return FakeResponse({"status": "IN_PROGRESS"})

    monkeypatch.setattr("app.services.video_generation_service.asyncio.sleep", no_wait)
    client = PendingClient()
    service = VideoGenerationService(settings(), client)

    with pytest.raises(AIServiceError) as caught:
        await service._wait_for_video(client, "https://foundry.example/providers/falai/v1/lightricks/ltx-2.5", "request-123")

    assert caught.value.code == "video_generation_timeout"
    assert client.polls == 120
    with pytest.raises(AIServiceError) as caught:
        await VideoGenerationService(settings(azure_fal_video_api_key=""), client).generate("Um robô")
    assert caught.value.code == "video_generation_not_configured"


@pytest.mark.asyncio
async def test_upstream_status_is_logged_without_logging_the_api_key(caplog):
    class UnauthorizedClient:
        async def post(self, url, **kwargs):
            request = httpx.Request("POST", url)
            response = httpx.Response(401, request=request)
            response.raise_for_status()

    with pytest.raises(AIServiceError) as caught:
        await VideoGenerationService(settings(), UnauthorizedClient()).generate("Um robô")

    assert caught.value.code == "video_authentication_failed"
    assert "stage=submit status=401 host=foundry.example" in caplog.text
    assert "video-key" not in caplog.text


@pytest.mark.asyncio
async def test_bad_request_logs_only_safe_provider_error_fields(caplog):
    class BadRequestClient:
        async def post(self, url, **kwargs):
            request = httpx.Request("POST", url)
            response = httpx.Response(400, request=request, json={
                "error": {
                    "code": "invalid_parameter",
                    "type": "invalid_request_error",
                    "param": "aspect_ratio",
                    "message": "invalid input prompt private prompt",
                },
            })
            response.raise_for_status()

    with pytest.raises(AIServiceError) as caught:
        await VideoGenerationService(settings(), BadRequestClient()).generate("private prompt")

    assert caught.value.code == "video_request_rejected"
    assert "upstream_code=invalid_parameter" in caplog.text
    assert "upstream_param=aspect_ratio" in caplog.text
    assert "private prompt" not in caplog.text
    assert "invalid input prompt [redacted]" in caplog.text


def test_video_route_returns_mp4():
    class FakeVideoService:
        async def generate(self, prompt, image_data=None):
            assert prompt == "Um robô se movimentando"
            assert image_data is None
            return b"mp4-content"

    app.dependency_overrides[get_video_generation_service] = lambda: FakeVideoService()
    try:
        response = TestClient(app).post("/api/videos/generate", json={"prompt": "Um robô se movimentando"})
        assert response.status_code == 200
        assert response.headers["content-type"] == "video/mp4"
        assert response.content == b"mp4-content"
    finally:
        app.dependency_overrides.clear()


def test_video_route_rejects_blank_prompt():
    response = TestClient(app).post("/api/videos/generate", json={"prompt": " "})
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "invalid_request"


def test_health_exposes_video_configuration_without_credentials():
    response = TestClient(app).get("/api/health")
    assert response.status_code == 200
    assert isinstance(response.json()["videoConfigured"], bool)
