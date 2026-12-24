import pytest

from app.config.env import is_configured_value, normalize_azure_openai_endpoint
from app.schemas.chat import ChatMessage
from app.services.assistant_service import MAX_HISTORY_MESSAGES, AssistantService, build_model_history


class FakeAIClient:
    def __init__(self):
        self.received = None

    async def stream(self, messages):
        self.received = messages
        yield "Olá"
        yield "!"


def test_endpoint_normalization_removes_auxiliary_foundry_path():
    endpoint = normalize_azure_openai_endpoint("https://recurso.services.ai.azure.com/api")
    assert endpoint == "https://recurso.services.ai.azure.com/openai/v1/"


def test_endpoint_normalization_does_not_duplicate_v1_path():
    endpoint = normalize_azure_openai_endpoint("https://recurso.openai.azure.com/openai/v1/")
    assert endpoint == "https://recurso.openai.azure.com/openai/v1/"


@pytest.mark.parametrize(
    "value",
    ["", "sua_chave_de_api_aqui", "sua-regiao-da-azure", "nome-do-deployment-no-azure-openai"],
)
def test_placeholder_values_are_not_considered_configured(value):
    assert not is_configured_value(value)


def test_history_adds_personality_and_limits_messages():
    messages = [ChatMessage(role="user", content=f"mensagem {index}") for index in range(30)]
    history = build_model_history(messages)
    assert history[0]["role"] == "system"
    assert "NEXO" in history[0]["content"]
    assert len(history) == MAX_HISTORY_MESSAGES + 1
    assert history[-1]["content"] == "mensagem 29"
    assert "Response language for this turn: Brazilian Portuguese" in history[0]["content"]
    assert "Use this language from your very first words" in history[0]["content"]


def test_history_adds_only_approved_memory_context_when_provided():
    history = build_model_history(
        [ChatMessage(role="user", content="Como prefere que eu te chame?")],
        memories=[{"content": "O usuário prefere ser chamado de Felipe."}],
    )

    assert "Memórias pessoais aprovadas pelo usuário" in history[0]["content"]
    assert "prefere ser chamado de Felipe" in history[0]["content"]


def test_portuguese_message_overrides_english_interface_language():
    history = build_model_history([ChatMessage(role="user", content="Oi Nexo, tudo bem?")], language="en-US")
    assert "Response language for this turn: Brazilian Portuguese" in history[0]["content"]


def test_english_message_keeps_english_interface_language():
    history = build_model_history([ChatMessage(role="user", content="Hello Nexo, how are you?")], language="en-US")
    assert "Response language for this turn: English (United States)" in history[0]["content"]


@pytest.mark.asyncio
async def test_service_streams_provider_deltas():
    provider = FakeAIClient()
    service = AssistantService(provider)
    deltas = [delta async for delta in service.stream_reply([ChatMessage(role="user", content="Oi")])]
    assert deltas == ["Olá", "!"]
    assert provider.received[0]["role"] == "system"
