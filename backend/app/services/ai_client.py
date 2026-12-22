"""Adaptador isolado do provedor de IA usado pelo NEXO."""

from __future__ import annotations

from collections.abc import AsyncIterator, Sequence
import sys
from typing import Any

import openai
from openai import AsyncOpenAI
import truststore

from app.config.env import Settings, get_settings


if sys.platform == "win32":
    # Usa o repositório de certificados do Windows sem desativar a validação TLS.
    truststore.inject_into_ssl()


class AIServiceError(Exception):
    def __init__(self, code: str, message: str, status_code: int = 503) -> None:
        super().__init__(message)
        self.code, self.message, self.status_code = code, message, status_code


class AIClient:
    def __init__(self, settings: Settings | None = None, client: Any | None = None) -> None:
        self.settings = settings or get_settings()
        self._client = client

    def _get_client(self) -> Any:
        if self.settings.ai_provider not in {"azure_openai", "nvidia_nim"}:
            raise AIServiceError("ai_provider_unsupported", "O provedor de IA configurado ainda não é suportado.")
        if not self.settings.ai_configured:
            raise AIServiceError("ai_not_configured", "O chat de IA ainda não foi configurado no servidor.")
        if self._client is None:
            if self.settings.ai_provider == "nvidia_nim":
                self._client = AsyncOpenAI(
                    api_key=self.settings.nvidia_api_key,
                    base_url=self.settings.nvidia_api_base_url,
                    timeout=self.settings.ai_timeout_seconds,
                    max_retries=1,
                )
                return self._client
            self._client = AsyncOpenAI(
                api_key=self.settings.azure_openai_api_key,
                base_url=self.settings.azure_openai_endpoint,
                timeout=self.settings.ai_timeout_seconds,
                max_retries=1,
            )
        return self._client

    async def stream(self, messages: Sequence[dict[str, Any]]) -> AsyncIterator[str]:
        try:
            if self.settings.ai_provider == "nvidia_nim":
                nvidia_messages = []
                for message in messages:
                    content = message["content"]
                    if isinstance(content, list):
                        parts = []
                        for part in content:
                            if part.get("type") == "input_text":
                                parts.append({"type": "text", "text": part["text"]})
                            elif part.get("type") == "input_image":
                                parts.append({"type": "image_url", "image_url": {"url": part["image_url"]}})
                        content = parts
                    nvidia_messages.append({"role": message["role"], "content": content})
                events = await self._get_client().chat.completions.create(
                    model=self.settings.nvidia_model,
                    messages=nvidia_messages,
                    max_tokens=self.settings.ai_max_output_tokens,
                    temperature=0.2,
                    stream=True,
                    extra_body={"chat_template_kwargs": {"enable_thinking": False}},
                )
                async for event in events:
                    choices = getattr(event, "choices", [])
                    if choices:
                        delta = getattr(choices[0].delta, "content", None)
                        if delta:
                            yield delta
                return
            events = await self._get_client().responses.create(
                model=self.settings.ai_model,
                input=list(messages),
                max_output_tokens=self.settings.ai_max_output_tokens,
                stream=True,
                store=False,
            )
            async for event in events:
                if getattr(event, "type", "") == "response.output_text.delta":
                    delta = getattr(event, "delta", "")
                    if delta:
                        yield delta
                elif getattr(event, "type", "") in {"response.failed", "response.incomplete"}:
                    raise AIServiceError("ai_generation_failed", "Não foi possível concluir a resposta.")
        except AIServiceError:
            raise
        except openai.AuthenticationError as error:
            raise AIServiceError("ai_authentication_failed", "As credenciais do modelo são inválidas.") from error
        except openai.NotFoundError as error:
            raise AIServiceError("ai_model_not_found", "O deployment de IA configurado não foi encontrado.") from error
        except openai.RateLimitError as error:
            raise AIServiceError("ai_rate_limited", "O serviço de IA está temporariamente no limite.", 429) from error
        except openai.APITimeoutError as error:
            raise AIServiceError("ai_timeout", "O serviço de IA demorou demais para responder.", 504) from error
        except (openai.APIConnectionError, openai.APIStatusError) as error:
            raise AIServiceError("ai_unavailable", "O serviço de IA está temporariamente indisponível.") from error
