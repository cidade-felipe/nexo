import base64
from dataclasses import replace
from types import SimpleNamespace

import pytest

from app.config.env import Settings
from app.services.ai_client import AIServiceError
from app.services.image_generation_service import ImageGenerationService


def settings(**changes) -> Settings:
    base = Settings(
        ai_provider="azure_openai", ai_model="chat-deployment", ai_max_output_tokens=800,
        azure_openai_api_key="chat-key", azure_openai_endpoint="https://chat.example/openai/v1/",
        azure_openai_api_version="", azure_speech_key="", azure_speech_region="",
        azure_speech_voice="pt-BR-AntonioNeural", azure_speech_language="pt-BR",
        azure_speech_pitch="-15%", azure_speech_range="-40%", azure_speech_rate="-5%",
        port=3000, frontend_url="http://localhost:5173",
        azure_openai_image_api_key="image-key",
        azure_openai_image_endpoint="https://image.example/openai/v1/",
        azure_openai_image_model="gpt-image-2.6-sunburst",
    )
    return replace(base, **changes)


@pytest.mark.asyncio
async def test_generation_uses_configured_deployment_and_decodes_png():
    class FakeImages:
        async def generate(self, **kwargs):
            self.kwargs = kwargs
            return SimpleNamespace(data=[SimpleNamespace(b64_json=base64.b64encode(b"png-bytes").decode())])

    client = SimpleNamespace(images=FakeImages())
    service = ImageGenerationService(settings(), client)
    result = await service.generate("Desenhe um robô")

    assert result == b"png-bytes"
    assert client.images.kwargs["model"] == "gpt-image-2.6-sunburst"
    assert client.images.kwargs["prompt"] == "Desenhe um robô"
    assert client.images.kwargs["extra_query"] == {"api-version": "preview"}


@pytest.mark.asyncio
async def test_generation_requires_image_credentials():
    service = ImageGenerationService(settings(azure_openai_image_api_key=""))
    with pytest.raises(AIServiceError) as caught:
        await service.generate("Um robô")
    assert caught.value.code == "image_generation_not_configured"


@pytest.mark.asyncio
async def test_edit_sends_uploaded_png_and_decodes_result():
    class FakeImages:
        async def edit(self, **kwargs):
            self.kwargs = kwargs
            return SimpleNamespace(data=[SimpleNamespace(b64_json=base64.b64encode(b"edited-png").decode())])

    client = SimpleNamespace(images=FakeImages())
    service = ImageGenerationService(settings(), client)
    source = f"data:image/png;base64,{base64.b64encode(b'original-png').decode()}"
    result = await service.edit("Adicione um fundo azul", source)

    assert result == b"edited-png"
    assert client.images.kwargs["prompt"] == "Adicione um fundo azul"
    assert client.images.kwargs["image"] == ("referencia.png", b"original-png", "image/png")


@pytest.mark.asyncio
async def test_edit_rejects_webp_before_calling_provider():
    service = ImageGenerationService(settings(), SimpleNamespace())
    source = f"data:image/webp;base64,{base64.b64encode(b'webp').decode()}"
    with pytest.raises(AIServiceError) as caught:
        await service.edit("Mude a cor", source)
    assert caught.value.code == "image_input_unsupported"
