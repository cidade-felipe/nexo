import pytest

from app.schemas.chat import ChatMessage
from app.services.assistant_service import MAX_HISTORY_MESSAGES, AssistantService, build_model_history


class FakeAIClient:
    def __init__(self):
        self.received = None

    async def stream(self, messages):
        self.received = messages
        yield "Olá"
        yield "!"


def test_history_adds_personality_and_limits_messages():
    messages = [ChatMessage(role="user", content=f"mensagem {index}") for index in range(30)]
    history = build_model_history(messages)
    assert history[0]["role"] == "system"
    assert "NEXO" in history[0]["content"]
    assert len(history) == MAX_HISTORY_MESSAGES + 1
    assert history[-1]["content"] == "mensagem 29"


@pytest.mark.asyncio
async def test_service_streams_provider_deltas():
    provider = FakeAIClient()
    service = AssistantService(provider)
    deltas = [delta async for delta in service.stream_reply([ChatMessage(role="user", content="Oi")])]
    assert deltas == ["Olá", "!"]
    assert provider.received[0]["role"] == "system"
