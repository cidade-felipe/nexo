"""Contratos para fatos duráveis aprovados pelo usuário."""

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator


MemoryCategory = Literal["identity", "preference", "project", "other"]


class MemoryInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    category: MemoryCategory
    content: str = Field(min_length=1, max_length=1200)

    @field_validator("content")
    @classmethod
    def content_must_not_be_blank(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("A memória não pode ficar vazia.")
        return value
