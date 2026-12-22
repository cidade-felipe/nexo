import base64

from fastapi.testclient import TestClient

from app.main import app
from app.routes.image_routes import get_image_generation_service


class FakeImageService:
    async def generate(self, prompt):
        assert prompt == "Um robô azul"
        return b"fake-png"

    async def edit(self, prompt, image_data):
        assert prompt == "Adicione uma estrela"
        assert image_data == "data:image/png;base64,b3JpZ2luYWw="
        return b"edited-png"


def test_image_generation_returns_png_data_url():
    app.dependency_overrides[get_image_generation_service] = lambda: FakeImageService()
    try:
        response = TestClient(app).post("/api/images/generate", json={"prompt": "  Um robô azul  "})
        assert response.status_code == 200
        assert response.json()["image_data"] == f"data:image/png;base64,{base64.b64encode(b'fake-png').decode()}"
    finally:
        app.dependency_overrides.clear()


def test_image_generation_rejects_blank_prompt():
    response = TestClient(app).post("/api/images/generate", json={"prompt": "  "})
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "invalid_request"


def test_image_edit_returns_edited_png():
    app.dependency_overrides[get_image_generation_service] = lambda: FakeImageService()
    try:
        response = TestClient(app).post("/api/images/generate", json={
            "prompt": "Adicione uma estrela",
            "image_data": "data:image/png;base64,b3JpZ2luYWw=",
        })
        assert response.status_code == 200
        assert response.json()["image_data"] == f"data:image/png;base64,{base64.b64encode(b'edited-png').decode()}"
    finally:
        app.dependency_overrides.clear()
