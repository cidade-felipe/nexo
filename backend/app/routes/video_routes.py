"""Rotas internas para geração de vídeos pelo NEXO."""

from fastapi import APIRouter, Depends
from fastapi.responses import Response
from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.services.video_generation_service import VideoGenerationService

router = APIRouter(prefix="/api/videos", tags=["videos"])


class VideoGenerationRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    prompt: str = Field(min_length=1, max_length=5_000)
    image_data: str | None = Field(default=None, max_length=8_100_000)

    @field_validator("prompt")
    @classmethod
    def prompt_must_not_be_blank(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("A descrição do vídeo não pode estar vazia.")
        return value

    @field_validator("image_data")
    @classmethod
    def image_must_be_data_url(cls, value: str | None) -> str | None:
        if value is not None and not value.startswith(("data:image/jpeg;base64,", "data:image/png;base64,", "data:image/webp;base64,")):
            raise ValueError("A imagem deve ser JPEG, PNG ou WebP.")
        return value


def get_video_generation_service() -> VideoGenerationService:
    return VideoGenerationService()


@router.post("/generate")
async def generate_video(
    payload: VideoGenerationRequest,
    service: VideoGenerationService = Depends(get_video_generation_service),
) -> Response:
    video = await service.generate(payload.prompt, payload.image_data)
    return Response(content=video, media_type="video/mp4", headers={"Cache-Control": "no-store"})
