import asyncio

from app.middleware.request_size_limit import RequestBodyLimitMiddleware


def _run_middleware(headers, messages, limit=4, path="/"):
    downstream_calls = []
    sent = []
    queue = iter(messages)

    async def downstream(scope, receive, send):
        body = bytearray()
        while True:
            message = await receive()
            body.extend(message.get("body", b""))
            if not message.get("more_body", False):
                break
        downstream_calls.append(bytes(body))
        await send({"type": "http.response.start", "status": 200, "headers": []})
        await send({"type": "http.response.body", "body": b"ok"})

    async def receive():
        return next(queue)

    async def send(message):
        sent.append(message)

    app = RequestBodyLimitMiddleware(downstream, max_body_bytes=limit)
    asyncio.run(app({"type": "http", "path": path, "headers": headers}, receive, send))
    return downstream_calls, sent


def test_rejects_oversized_content_length_before_reading_body():
    downstream_calls, sent = _run_middleware(
        [(b"content-length", b"5")],
        [],
    )

    assert downstream_calls == []
    assert sent[0]["status"] == 413
    assert b"request_too_large" in sent[1]["body"]


def test_rejects_streaming_body_without_content_length_when_limit_is_exceeded():
    downstream_calls, sent = _run_middleware(
        [],
        [
            {"type": "http.request", "body": b"abc", "more_body": True},
            {"type": "http.request", "body": b"de", "more_body": False},
        ],
    )

    assert downstream_calls == []
    assert sent[0]["status"] == 413


def test_replays_body_at_configured_limit_unchanged():
    downstream_calls, sent = _run_middleware(
        [],
        [
            {"type": "http.request", "body": b"ab", "more_body": True},
            {"type": "http.request", "body": b"cd", "more_body": False},
        ],
    )

    assert downstream_calls == [b"abcd"]
    assert sent[0]["status"] == 200


def test_uses_small_audio_limit_before_downstream_reads_body():
    downstream_calls, sent = _run_middleware(
        [(b"content-length", b"5000001")],
        [],
        path="/api/voicelive/detect-language",
    )

    assert downstream_calls == []
    assert sent[0]["status"] == 413


def test_uses_sdp_limit_before_downstream_reads_body():
    downstream_calls, sent = _run_middleware(
        [(b"content-length", b"200001")],
        [],
        path="/api/voicelive/offer",
    )

    assert downstream_calls == []
    assert sent[0]["status"] == 413
