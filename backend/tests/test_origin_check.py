import asyncio

from app.middleware.origin_check import OriginCheckMiddleware


def _send_request(origin):
    downstream_calls = []
    sent = []

    async def downstream(scope, receive, send):
        downstream_calls.append(True)
        await send({"type": "http.response.start", "status": 200, "headers": []})
        await send({"type": "http.response.body", "body": b"ok"})

    async def receive():
        return {"type": "http.request", "body": b"", "more_body": False}

    async def send(message):
        sent.append(message)

    headers = [] if origin is None else [(b"origin", origin.encode("ascii"))]
    app = OriginCheckMiddleware(downstream, ["http://localhost:5173"])
    asyncio.run(app({"type": "http", "method": "POST", "headers": headers}, receive, send))
    return downstream_calls, sent


def test_rejects_cross_origin_mutation_before_downstream():
    downstream_calls, sent = _send_request("https://attacker.example")

    assert downstream_calls == []
    assert sent[0]["status"] == 403
    assert b"cross_origin_request" in sent[1]["body"]


def test_allows_configured_frontend_origin():
    downstream_calls, sent = _send_request("http://localhost:5173")

    assert downstream_calls == [True]
    assert sent[0]["status"] == 200


def test_allows_non_browser_request_without_origin():
    downstream_calls, sent = _send_request(None)

    assert downstream_calls == [True]
    assert sent[0]["status"] == 200
