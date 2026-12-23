"""Limite o tamanho do corpo antes que as rotas o carreguem em memória."""

from __future__ import annotations

import json
from collections.abc import Awaitable, Callable
from typing import Any

ASGIApp = Callable[[dict[str, Any], Callable[..., Awaitable[dict[str, Any]]], Callable[..., Awaitable[None]]], Awaitable[None]]
DEFAULT_MAX_REQUEST_BODY_BYTES = 32 * 1024 * 1024
PATH_BODY_LIMITS = {
    "/api/voicelive/detect-language": 5_000_000,
    "/api/voicelive/offer": 200_000,
}


class RequestBodyLimitMiddleware:
    """Rejeita corpos HTTP acima do limite por comprimento ou streaming."""

    def __init__(self, app: ASGIApp, max_body_bytes: int = DEFAULT_MAX_REQUEST_BODY_BYTES) -> None:
        self.app = app
        self.max_body_bytes = max_body_bytes

    async def __call__(
        self,
        scope: dict[str, Any],
        receive: Callable[..., Awaitable[dict[str, Any]]],
        send: Callable[..., Awaitable[None]],
    ) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        max_body_bytes = PATH_BODY_LIMITS.get(scope.get("path", ""), self.max_body_bytes)
        headers = dict(scope.get("headers", []))
        raw_content_length = headers.get(b"content-length", b"")
        try:
            if raw_content_length and int(raw_content_length) > max_body_bytes:
                await self._too_large(send)
                return
        except ValueError:
            # A contagem real abaixo continua protegendo cabeçalhos inválidos.
            pass

        body_messages: list[dict[str, Any]] = []
        body_size = 0
        while True:
            message = await receive()
            if message["type"] == "http.disconnect":
                return
            if message["type"] != "http.request":
                continue
            body_size += len(message.get("body", b""))
            if body_size > max_body_bytes:
                await self._too_large(send)
                return
            body_messages.append(message)
            if not message.get("more_body", False):
                break

        message_index = 0

        async def replay_body() -> dict[str, Any]:
            nonlocal message_index
            if message_index < len(body_messages):
                result = body_messages[message_index]
                message_index += 1
                return result
            return await receive()

        await self.app(scope, replay_body, send)

    async def _too_large(self, send: Callable[..., Awaitable[None]]) -> None:
        body = json.dumps(
            {"error": {"code": "request_too_large", "message": "O corpo da requisição excede o limite permitido."}},
            ensure_ascii=False,
        ).encode("utf-8")
        await send({
            "type": "http.response.start",
            "status": 413,
            "headers": [(b"content-type", b"application/json; charset=utf-8"), (b"content-length", str(len(body)).encode("ascii"))],
        })
        await send({"type": "http.response.body", "body": body})
