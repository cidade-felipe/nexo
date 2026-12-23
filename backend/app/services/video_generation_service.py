"""Geração de vídeo e áudio pelo Fal-LTX-2.5-Pro no Microsoft Foundry."""

from __future__ import annotations

import asyncio
import logging
import re
from typing import Any
from urllib.parse import urljoin, urlparse

import httpx

from app.config.env import Settings, get_settings
from app.services.ai_client import AIServiceError

MODEL_PATH = "/providers/falai/v1/lightricks/ltx-2.5"
IMAGE_DATA_URL = re.compile(r"^data:image/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$")
VIDEO_POLL_INTERVAL_SECONDS = 5
VIDEO_MAX_POLL_ATTEMPTS = 120
LOGGER = logging.getLogger(__name__)


class VideoGenerationService:
    def __init__(self, settings: Settings | None = None, client: Any | None = None) -> None:
        self.settings = settings or get_settings()
        self._client = client

    def _get_client(self) -> Any:
        if not self.settings.video_generation_configured:
            raise AIServiceError(
                "video_generation_not_configured",
                "Configure a chave, o endpoint do recurso Foundry (.services.ai.azure.com) e o nome do deployment de vídeo.",
            )
        if self._client is None:
            self._client = httpx.AsyncClient(
                timeout=httpx.Timeout(45.0, connect=10.0),
                follow_redirects=False,
            )
        return self._client

    @property
    def _headers(self) -> dict[str, str]:
        return {
            "api-key": self.settings.azure_fal_video_api_key,
            "Content-Type": "application/json",
        }

    async def generate(self, prompt: str, image_data: str | None = None) -> bytes:
        if image_data and not IMAGE_DATA_URL.fullmatch(image_data):
            raise AIServiceError("video_input_invalid", "A imagem anexada precisa ser PNG, JPEG ou WebP.", 422)

        endpoint = self.settings.azure_fal_video_endpoint + MODEL_PATH
        mode = "image-to-video" if image_data else "text-to-video"
        request_url = f"{endpoint}/{mode}/pro"
        payload: dict[str, object] = {
            "model": self.settings.azure_fal_video_model,
            "prompt": prompt,
            "duration": "auto",
            "resolution": "1080p",
            # The Pro text route accepts only 16:9/9:16; auto is valid for
            # image-to-video, where the frame determines the aspect ratio.
            "aspect_ratio": "auto" if image_data else "16:9",
            "generate_audio": True,
        }
        if image_data:
            # O contrato Fal usa image_url; data URL mantém o anexo local fora
            # de um serviço público de hospedagem e não o envia ao navegador remoto.
            payload["image_url"] = image_data

        client = self._get_client()
        try:
            response = await client.post(request_url, headers=self._headers, json=payload)
            response.raise_for_status()
            submission = response.json()
            request_id = submission.get("request_id")
            if not isinstance(request_id, str) or not re.fullmatch(r"[A-Za-z0-9_-]{1,200}", request_id):
                raise AIServiceError("video_generation_failed", "O serviço não retornou um identificador de vídeo válido.")
            video_url = await self._wait_for_video(client, endpoint, request_id)
            return await self._download_video(client, video_url)
        except AIServiceError:
            raise
        except httpx.TimeoutException as error:
            LOGGER.warning("Fal-LTX timed out while processing video request.")
            raise AIServiceError("video_generation_timeout", "A geração do vídeo demorou demais para responder.", 504) from error
        except httpx.HTTPStatusError as error:
            status = error.response.status_code
            request_url = error.request.url
            path = request_url.path
            if path.endswith("/status"):
                stage = "status"
            elif "/requests/" in path:
                stage = "result"
            elif path.endswith(("/text-to-video/pro", "/image-to-video/pro")):
                stage = "submit"
            else:
                stage = "download"
            provider_error: dict[str, Any] = {}
            if status >= 400 and stage != "download":
                try:
                    body = error.response.json()
                    candidate = body.get("error", body) if isinstance(body, dict) else {}
                    if isinstance(candidate, dict):
                        provider_error = candidate
                except ValueError:
                    pass
            provider_code = _safe_error_field(provider_error.get("code"))
            provider_type = _safe_error_field(provider_error.get("type"))
            provider_param = _safe_error_field(provider_error.get("param"))
            body_preview = _safe_response_preview(
                error.response.text,
                prompt=prompt,
                image_data=image_data,
                api_key=self.settings.azure_fal_video_api_key,
            )
            LOGGER.warning(
                "Fal-LTX request failed: stage=%s status=%s host=%s path=%s content_type=%s upstream_code=%s upstream_type=%s upstream_param=%s upstream_body=%s",
                stage,
                status,
                request_url.host,
                path,
                error.response.headers.get("content-type", "unknown"),
                provider_code,
                provider_type,
                provider_param,
                body_preview,
            )
            if status in {401, 403}:
                raise AIServiceError("video_authentication_failed", f"O Foundry recusou as credenciais de vídeo (HTTP {status}, etapa {stage}).", 502) from error
            if status == 404:
                if stage == "download":
                    raise AIServiceError("video_download_failed", "O Foundry concluiu a solicitação, mas o arquivo de vídeo não pôde ser baixado.", 502) from error
                raise AIServiceError("video_model_not_found", f"A rota ou o deployment de vídeo não foi encontrado (HTTP 404, etapa {stage}).", 502) from error
            if status == 429:
                raise AIServiceError("video_rate_limited", "O serviço de vídeo está temporariamente no limite.", 429) from error
            if status == 400:
                field = f", campo {provider_param}" if provider_param != "unknown" else ""
                raise AIServiceError("video_request_rejected", f"O Foundry rejeitou a requisição de vídeo (HTTP 400, etapa {stage}{field}).", 502) from error
            raise AIServiceError("video_generation_failed", "Não foi possível gerar o vídeo com o serviço configurado.", 502) from error
        except (httpx.HTTPError, ValueError, TypeError) as error:
            raise AIServiceError("video_generation_unavailable", "O serviço de vídeo está temporariamente indisponível.", 502) from error

    async def _wait_for_video(self, client: Any, endpoint: str, request_id: str) -> str:
        for _ in range(VIDEO_MAX_POLL_ATTEMPTS):
            await asyncio.sleep(VIDEO_POLL_INTERVAL_SECONDS)
            response = await client.get(
                f"{endpoint}/requests/{request_id}/status",
                headers=self._headers,
            )
            response.raise_for_status()
            state = response.json().get("status")
            if state == "COMPLETED":
                result_response = await client.get(
                    f"{endpoint}/requests/{request_id}",
                    headers=self._headers,
                )
                result_response.raise_for_status()
                video = result_response.json().get("video")
                video_url = video.get("url") if isinstance(video, dict) else None
                if not isinstance(video_url, str) or urlparse(video_url).scheme != "https":
                    raise AIServiceError("video_result_invalid", "O serviço retornou um endereço de vídeo inválido.")
                return video_url
            if state in {"FAILED", "CANCELLED"}:
                raise AIServiceError("video_generation_failed", "O serviço não conseguiu concluir a geração do vídeo.")
        raise AIServiceError("video_generation_timeout", "A geração do vídeo excedeu o tempo limite.", 504)

    async def _download_video(self, client: Any, video_url: str) -> bytes:
        current_url = video_url
        foundry_host = urlparse(self.settings.azure_fal_video_endpoint).netloc.lower()
        for _ in range(6):
            current_parts = urlparse(current_url)
            if current_parts.scheme != "https" or not current_parts.netloc:
                raise AIServiceError("video_result_invalid", "O serviço retornou um endereço de vídeo inválido.")
            headers = {"api-key": self.settings.azure_fal_video_api_key} if current_parts.netloc.lower() == foundry_host else None
            response = await client.get(
                current_url,
                headers=headers,
                timeout=120.0,
                follow_redirects=False,
            )
            if response.status_code in {301, 302, 303, 307, 308}:
                location = response.headers.get("location")
                if not location:
                    raise AIServiceError("video_download_failed", "O serviço retornou um redirecionamento de vídeo inválido.")
                current_url = urljoin(current_url, location)
                continue
            response.raise_for_status()
            if not response.content:
                raise AIServiceError("video_generation_empty", "O serviço retornou um vídeo vazio.")
            return response.content
        raise AIServiceError("video_download_failed", "O download do vídeo excedeu o limite de redirecionamentos.", 502)


def _safe_error_field(value: object) -> str:
    if not isinstance(value, str) or not value.strip():
        return "unknown"
    return "".join(character for character in value.strip()[:80] if character.isalnum() or character in "._-") or "unknown"


def _safe_response_preview(body: str, *, prompt: str, image_data: str | None, api_key: str) -> str:
    redacted = body
    for sensitive_value in (prompt, image_data, api_key):
        if sensitive_value:
            redacted = redacted.replace(sensitive_value, "[redacted]")
    redacted = " ".join(redacted.split())
    return redacted[:600] or "empty"
