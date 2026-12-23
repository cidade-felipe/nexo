"""Orquestra histórico, personalidade e streaming do assistente."""

from __future__ import annotations

from collections.abc import AsyncIterator, Sequence
from typing import Any

from app.config.languages import SUPPORTED_LANGUAGES
from app.config.personality import SYSTEM_PROMPT
from app.schemas.chat import ChatMessage
from app.services.ai_client import AIClient

MAX_HISTORY_MESSAGES = 20
MAX_HISTORY_CHARACTERS = 24_000


def build_model_history(messages: Sequence[ChatMessage], language: str = "pt-BR") -> list[dict[str, Any]]:
    selected: list[ChatMessage] = []
    total = 0
    for message in reversed(messages[-MAX_HISTORY_MESSAGES:]):
        remaining = MAX_HISTORY_CHARACTERS - total
        if remaining <= 0:
            break
        selected.append(ChatMessage(role=message.role, content=message.content[-remaining:], image_data=message.image_data))
        total += min(len(message.content), remaining)
    selected.reverse()
    language_name = SUPPORTED_LANGUAGES.get(language, SUPPORTED_LANGUAGES["pt-BR"])
    system_prompt = f"{SYSTEM_PROMPT}\nSelected interface language (fallback only when the user's message language cannot be identified): {language_name}. The latest user message determines the response language by default."
    history: list[dict[str, Any]] = [{"role": "system", "content": system_prompt}]
    for item in selected:
        content: Any = item.content
        if item.image_data:
            content = [{"type": "input_text", "text": item.content}, {"type": "input_image", "image_url": item.image_data}]
        history.append({"role": item.role, "content": content})
    return history


class AssistantService:
    def __init__(self, ai_client: AIClient | None = None) -> None:
        self.ai_client = ai_client or AIClient()

    async def stream_reply(self, messages: Sequence[ChatMessage], language: str = "pt-BR") -> AsyncIterator[str]:
        async for delta in self.ai_client.stream(build_model_history(messages, language)):
            yield delta
