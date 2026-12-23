"""Bloqueia mutações iniciadas por páginas de outra origem no navegador."""

from __future__ import annotations

import json
from collections.abc import Awaitable, Callable, Iterable
from typing import Any
from urllib.parse import urlsplit

ASGIApp = Callable[[dict[str, Any], Callable[..., Awaitable[dict[str, Any]]], Callable[..., Awaitable[None]]], Awaitable[None]]
UNSAFE_METHODS = {"POST", "PUT", "PATCH", "DELETE"}


def _origin_tuple(value: str) -> tuple[str, str, int | None] | None:
    try:
        parsed = urlsplit(value)
        if parsed.scheme not in {"http", "https"} or not parsed.hostname or parsed.username or parsed.password:
            return None
        if parsed.path not in {"", "/"} or parsed.query or parsed.fragment:
            return None
        port = parsed.port
    except ValueError:
        return None
    if port == (443 if parsed.scheme == "https" else 80):
        port = None
    return parsed.scheme.lower(), parsed.hostname.lower(), port


class OriginCheckMiddleware:
    """Rejeita Origin explícita que não corresponda à interface do NEXO."""

    def __init__(self, app: ASGIApp, allowed_origins: Iterable[str]) -> None:
        self.app = app
        self.allowed_origins = {origin for value in allowed_origins if (origin := _origin_tuple(value))}

    async def __call__(
        self,
        scope: dict[str, Any],
        receive: Callable[..., Awaitable[dict[str, Any]]],
        send: Callable[..., Awaitable[None]],
    ) -> None:
        if scope["type"] == "http" and scope.get("method", "GET").upper() in UNSAFE_METHODS:
            headers = dict(scope.get("headers", []))
            raw_origin = headers.get(b"origin")
            # Clientes não navegador (por exemplo, chamadas locais de CLI) não
            # enviam Origin; navegadores sempre o definem em POST cross-origin.
            if raw_origin is not None:
                try:
                    origin = _origin_tuple(raw_origin.decode("ascii"))
                except UnicodeDecodeError:
                    origin = None
                if origin not in self.allowed_origins:
                    body = json.dumps(
                        {"error": {"code": "cross_origin_request", "message": "A origem da requisição não é permitida."}},
                        ensure_ascii=False,
                    ).encode("utf-8")
                    await send({
                        "type": "http.response.start",
                        "status": 403,
                        "headers": [(b"content-type", b"application/json; charset=utf-8"), (b"content-length", str(len(body)).encode("ascii"))],
                    })
                    await send({"type": "http.response.body", "body": body})
                    return
        await self.app(scope, receive, send)
