"""Modelos públicos da API de chat."""

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.config.languages import SUPPORTED_LANGUAGES


class ChatMessage(BaseModel):
    model_config = ConfigDict(extra="forbid")
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=12_000)
    image_data: str | None = Field(default=None, max_length=8_000_000)

    @field_validator("image_data")
    @classmethod
    def image_must_be_data_url(cls, value: str | None) -> str | None:
        if value is not None and not value.startswith(("data:image/jpeg;base64,", "data:image/png;base64,", "data:image/webp;base64,")):
            raise ValueError("A imagem deve ser JPEG, PNG ou WebP.")
        return value

    @field_validator("content")
    @classmethod
    def content_must_not_be_blank(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("A mensagem não pode estar vazia.")
        return value


class ChatRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    messages: list[ChatMessage] = Field(min_length=1, max_length=50)
    language: str = "pt-BR"

    @field_validator("language")
    @classmethod
    def language_must_be_supported(cls, value: str) -> str:
        if value not in SUPPORTED_LANGUAGES:
            raise ValueError("O idioma selecionado não é compatível.")
        return value

    @field_validator("messages")
    @classmethod
    def last_message_must_be_user(cls, value: list[ChatMessage]) -> list[ChatMessage]:
        if value[-1].role != "user":
            raise ValueError("A última mensagem deve ser do usuário.")
        return value
