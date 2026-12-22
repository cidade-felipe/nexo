"""Geração de imagens pelo deployment GPT Image configurado no Azure."""

from __future__ import annotations

import base64
import binascii
import re
from typing import Any

import openai
from openai import AsyncOpenAI

from app.config.env import Settings, get_settings
from app.services.ai_client import AIServiceError

IMAGE_DATA_URL = re.compile(r"^data:(image/(?:png|jpeg|webp));base64,([A-Za-z0-9+/]+={0,2})$")


class ImageGenerationService:
    def __init__(self, settings: Settings | None = None, client: Any | None = None) -> None:
        self.settings = settings or get_settings()
        self._client = client

    def _get_client(self) -> Any:
        if not self.settings.image_generation_configured:
            raise AIServiceError(
                "image_generation_not_configured",
                "A geração de imagens ainda não foi configurada no servidor.",
            )
        if self._client is None:
            self._client = AsyncOpenAI(
                api_key=self.settings.azure_openai_image_api_key,
                base_url=self.settings.azure_openai_image_endpoint,
                timeout=180,
                max_retries=1,
            )
        return self._client

    async def generate(self, prompt: str) -> bytes:
        try:
            response = await self._get_client().images.generate(
                model=self.settings.azure_openai_image_model,
                prompt=prompt,
                size="1024x1024",
                quality="medium",
                n=1,
                output_format="png",
                extra_query={"api-version": "preview"},
            )
            return self._decode_result(response)
        except AIServiceError:
            raise
        except openai.AuthenticationError as error:
            raise AIServiceError("image_authentication_failed", "As credenciais do modelo de imagem são inválidas.") from error
        except openai.NotFoundError as error:
            raise AIServiceError("image_model_not_found", "O deployment de imagem configurado não foi encontrado.") from error
        except openai.RateLimitError as error:
            raise AIServiceError("image_rate_limited", "O serviço de imagens está temporariamente no limite.", 429) from error
        except openai.APITimeoutError as error:
            raise AIServiceError("image_timeout", "A geração da imagem demorou demais para responder.", 504) from error
        except (openai.APIConnectionError, openai.APIStatusError) as error:
            raise AIServiceError("image_generation_unavailable", "O serviço de imagens está temporariamente indisponível.") from error

    async def edit(self, prompt: str, image_data: str) -> bytes:
        match = IMAGE_DATA_URL.fullmatch(image_data)
        if not match:
            raise AIServiceError("image_input_invalid", "Envie uma imagem PNG, JPEG ou WebP válida.", 422)
        mime_type, encoded = match.groups()
        if mime_type == "image/webp":
            raise AIServiceError("image_input_unsupported", "Para editar, use uma imagem PNG ou JPEG.", 422)
        try:
            image_bytes = base64.b64decode(encoded, validate=True)
        except (binascii.Error, ValueError) as error:
            raise AIServiceError("image_input_invalid", "Envie uma imagem PNG ou JPEG válida.", 422) from error
        try:
            response = await self._get_client().images.edit(
                model=self.settings.azure_openai_image_model,
                image=("referencia.png" if mime_type == "image/png" else "referencia.jpg", image_bytes, mime_type),
                prompt=prompt,
                size="1024x1024",
                quality="medium",
                n=1,
                output_format="png",
                extra_query={"api-version": "preview"},
            )
            return self._decode_result(response)
        except AIServiceError:
            raise
        except openai.AuthenticationError as error:
            raise AIServiceError("image_authentication_failed", "As credenciais do modelo de imagem são inválidas.") from error
        except openai.NotFoundError as error:
            raise AIServiceError("image_model_not_found", "O deployment de imagem configurado não foi encontrado.") from error
        except openai.RateLimitError as error:
            raise AIServiceError("image_rate_limited", "O serviço de imagens está temporariamente no limite.", 429) from error
        except openai.APITimeoutError as error:
            raise AIServiceError("image_timeout", "A geração da imagem demorou demais para responder.", 504) from error
        except (openai.APIConnectionError, openai.APIStatusError) as error:
            raise AIServiceError("image_edit_unavailable", "O serviço de edição de imagens está temporariamente indisponível.") from error

    @staticmethod
    def _decode_result(response: Any) -> bytes:
        if not response.data or not response.data[0].b64_json:
            raise AIServiceError("image_generation_empty", "O modelo não retornou uma imagem.")
        try:
            return base64.b64decode(response.data[0].b64_json, validate=True)
        except (binascii.Error, ValueError) as error:
            raise AIServiceError("image_generation_invalid", "O modelo retornou uma imagem inválida.") from error
