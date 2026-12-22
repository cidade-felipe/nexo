"""Rota de chat em streaming por Server-Sent Events."""

from __future__ import annotations

import json

from fastapi import APIRouter, Depends, Request
from fastapi.responses import StreamingResponse

from app.schemas.chat import ChatRequest
from app.services.ai_client import AIServiceError
from app.services.assistant_service import AssistantService

router = APIRouter(prefix="/api", tags=["chat"])


def get_assistant_service() -> AssistantService:
    return AssistantService()


def _sse(event: str, payload: dict[str, object]) -> str:
    return f"event: {event}\ndata: {json.dumps(payload, ensure_ascii=False)}\n\n"


@router.post("/chat")
async def chat(
    payload: ChatRequest,
    request: Request,
    service: AssistantService = Depends(get_assistant_service),
) -> StreamingResponse:
    async def event_stream():
        full_text = ""
        try:
            reply = (
                service.stream_reply(payload.messages)
                if payload.language == "pt-BR"
                else service.stream_reply(payload.messages, payload.language)
            )
            async for delta in reply:
                if await request.is_disconnected():
                    return
                full_text += delta
                yield _sse("delta", {"text": delta})
            yield _sse("done", {"text": full_text})
        except AIServiceError as error:
            yield _sse("error", {"code": error.code, "message": error.message})
        except Exception:
            yield _sse("error", {"code": "internal_error", "message": "Não foi possível gerar a resposta."})

    return StreamingResponse(
        event_stream(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )
