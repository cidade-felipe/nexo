"""Orquestra histórico, personalidade e streaming do assistente."""

from __future__ import annotations

from collections.abc import AsyncIterator, Sequence

from app.config.personality import SYSTEM_PROMPT
from app.schemas.chat import ChatMessage
from app.services.ai_client import AIClient

MAX_HISTORY_MESSAGES = 20
MAX_HISTORY_CHARACTERS = 24_000


def build_model_history(messages: Sequence[ChatMessage]) -> list[dict[str, str]]:
    selected: list[ChatMessage] = []
    total = 0
    for message in reversed(messages[-MAX_HISTORY_MESSAGES:]):
        remaining = MAX_HISTORY_CHARACTERS - total
        if remaining <= 0:
            break
        selected.append(ChatMessage(role=message.role, content=message.content[-remaining:]))
        total += min(len(message.content), remaining)
    selected.reverse()
    return [{"role": "system", "content": SYSTEM_PROMPT}] + [
        {"role": item.role, "content": item.content} for item in selected
    ]


class AssistantService:
    def __init__(self, ai_client: AIClient | None = None) -> None:
        self.ai_client = ai_client or AIClient()

    async def stream_reply(self, messages: Sequence[ChatMessage]) -> AsyncIterator[str]:
        async for delta in self.ai_client.stream(build_model_history(messages)):
            yield delta
