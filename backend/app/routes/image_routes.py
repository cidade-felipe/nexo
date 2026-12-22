"""Rotas para criar imagens a partir de prompts enviados ao NEXO."""

import base64

from fastapi import APIRouter, Depends
from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.services.image_generation_service import ImageGenerationService

router = APIRouter(prefix="/api/images", tags=["images"])


class ImageGenerationRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    prompt: str = Field(min_length=1, max_length=4_000)
    image_data: str | None = Field(default=None, max_length=8_000_000)

    @field_validator("prompt")
    @classmethod
    def prompt_must_not_be_blank(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("A descrição da imagem não pode estar vazia.")
        return value

    @field_validator("image_data")
    @classmethod
    def image_must_be_data_url(cls, value: str | None) -> str | None:
        if value is not None and not value.startswith(("data:image/jpeg;base64,", "data:image/png;base64,", "data:image/webp;base64,")):
            raise ValueError("A imagem deve ser JPEG, PNG ou WebP.")
        return value


def get_image_generation_service() -> ImageGenerationService:
    return ImageGenerationService()


@router.post("/generate")
async def generate_image(
    payload: ImageGenerationRequest,
    service: ImageGenerationService = Depends(get_image_generation_service),
) -> dict[str, str]:
    image = (
        await service.edit(payload.prompt, payload.image_data)
        if payload.image_data
        else await service.generate(payload.prompt)
    )
    return {"image_data": f"data:image/png;base64,{base64.b64encode(image).decode('ascii')}"}
