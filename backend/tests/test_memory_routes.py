from fastapi.testclient import TestClient

from app.main import app
from app.routes import memory_routes


def test_memory_crud(monkeypatch):
    records = []

    def create(category, content):
        item = {"id": 1, "category": category, "content": content, "source": "manual"}
        records.append(item)
        return item

    def update(memory_id, category, content):
        if memory_id != 1:
            return None
        records[0].update(category=category, content=content)
        return records[0]

    def delete(memory_id):
        if memory_id != 1:
            return False
        records.clear()
        return True

    monkeypatch.setattr(memory_routes, "list_memories", lambda: records)
    monkeypatch.setattr(memory_routes, "create_memory", create)
    monkeypatch.setattr(memory_routes, "update_memory", update)
    monkeypatch.setattr(memory_routes, "delete_memory", delete)

    client = TestClient(app)
    created = client.post("/api/memories", json={"category": "identity", "content": "Meu nome é Felipe."})
    assert created.status_code == 201
    assert created.json()["content"] == "Meu nome é Felipe."
    assert client.get("/api/memories").json()["memories"][0]["category"] == "identity"

    updated = client.patch("/api/memories/1", json={"category": "preference", "content": "Prefiro respostas curtas."})
    assert updated.status_code == 200
    assert updated.json()["category"] == "preference"
    assert client.delete("/api/memories/1").status_code == 204
    assert client.get("/api/memories").json()["memories"] == []
