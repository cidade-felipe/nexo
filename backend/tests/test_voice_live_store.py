from dataclasses import replace

import pytest

from app.config.env import Settings
from app.config import env
from app.services import voice_live_store


def _settings(**changes):
    base = Settings(
        ai_provider="azure_openai",
        ai_model="deployment",
        ai_max_output_tokens=800,
        azure_openai_api_key="",
        azure_openai_endpoint="",
        azure_openai_api_version="",
        azure_speech_key="",
        azure_speech_region="",
        azure_speech_voice="pt-BR-AntonioNeural",
        azure_speech_language="pt-BR",
        azure_speech_pitch="-15%",
        azure_speech_range="-40%",
        azure_speech_rate="-5%",
        port=3000,
        frontend_url="http://localhost:5173",
    )
    return replace(base, **changes)


def test_separate_database_settings_accept_password_with_uri_special_characters():
    password = "p@ss:/?#[word]"
    settings = _settings(
        database_host="localhost",
        database_port=5432,
        database_name="nexo",
        database_user="nexo-user",
        database_password=password,
        database_sslmode="require",
    )

    assert settings.database_configured is True
    assert settings.database_password == password


def test_connect_passes_separate_credentials_without_building_a_url(monkeypatch):
    password = "p@ss:/?#[word]"
    settings = _settings(
        database_host="db.example.test",
        database_port=5433,
        database_name="nexo",
        database_user="nexo-user",
        database_password=password,
        database_sslmode="require",
    )
    calls = []

    class FakeConnection:
        def close(self):
            pass

    def fake_connect(*args, **kwargs):
        calls.append((args, kwargs))
        return FakeConnection()

    monkeypatch.setattr(voice_live_store, "get_settings", lambda: settings)
    monkeypatch.setattr(voice_live_store, "_SCHEMA_READY", True)
    monkeypatch.setattr(voice_live_store.psycopg, "connect", fake_connect)

    connection = voice_live_store._connect()

    assert isinstance(connection, FakeConnection)
    assert calls[0][0] == ()
    assert calls[0][1]["password"] == password
    assert calls[0][1]["host"] == "db.example.test"
    assert calls[0][1]["port"] == 5433
    assert calls[0][1]["dbname"] == "nexo"
    assert calls[0][1]["user"] == "nexo-user"
    assert calls[0][1]["sslmode"] == "require"


def test_first_postgres_connection_creates_all_conversation_tables(monkeypatch):
    statements = []
    commits = []

    class FakeCursor:
        def __enter__(self):
            return self

        def __exit__(self, *_args):
            return False

        def execute(self, statement):
            statements.append(statement)

    class FakeConnection:
        def cursor(self):
            return FakeCursor()

        def commit(self):
            commits.append(True)

        def close(self):
            pass

    connection = FakeConnection()
    settings = _settings(
        database_host="localhost",
        database_name="nexo",
        database_user="nexo-user",
    )
    monkeypatch.setattr(voice_live_store, "get_settings", lambda: settings)
    monkeypatch.setattr(voice_live_store, "_SCHEMA_READY", False)
    monkeypatch.setattr(voice_live_store.psycopg, "connect", lambda **_kwargs: connection)

    assert voice_live_store._connect() is connection
    assert len(statements) == len(voice_live_store.SCHEMA_STATEMENTS)
    assert any("CREATE TABLE IF NOT EXISTS user_memories" in statement for statement in statements)
    assert any("CREATE TABLE IF NOT EXISTS nexo_users" in statement for statement in statements)
    assert commits == [True]


def test_connect_reports_missing_postgres_configuration(monkeypatch):
    monkeypatch.setattr(voice_live_store, "get_settings", lambda: _settings())

    with pytest.raises(voice_live_store.DatabaseNotConfigured):
        voice_live_store._connect()


def test_relevant_memories_prioritize_matching_project_and_keep_identity(monkeypatch):
    monkeypatch.setattr(voice_live_store, "list_memories", lambda _user_id="local": [
        {"id": 1, "category": "project", "content": "Felipe está desenvolvendo o NEXO."},
        {"id": 2, "category": "preference", "content": "Prefere respostas concisas."},
        {"id": 3, "category": "identity", "content": "O usuário se chama Felipe."},
    ])

    result = voice_live_store.relevant_memories("Como está o desenvolvimento do Nexo?")

    assert [item["id"] for item in result] == [1, 3]


def test_database_url_is_supported_when_separate_fields_are_empty():
    settings = _settings(database_url="postgresql://nexo:secret@localhost/nexo")

    assert settings.database_configured is True


def test_get_settings_reads_separate_postgres_variables_without_uri_encoding(monkeypatch):
    monkeypatch.setattr(env, "load_dotenv", lambda *_args, **_kwargs: None)
    monkeypatch.setenv("DATABASE_HOST", "db.example.test")
    monkeypatch.setenv("DATABASE_PORT", "5433")
    monkeypatch.setenv("DATABASE_NAME", "nexo")
    monkeypatch.setenv("DATABASE_USER", "nexo-user")
    monkeypatch.setenv("DATABASE_PASSWORD", "p@ss:/?#[word]")
    monkeypatch.setenv("DATABASE_SSLMODE", "require")
    monkeypatch.delenv("DATABASE_URL", raising=False)
    env.get_settings.cache_clear()
    try:
        settings = env.get_settings()
        assert settings.database_configured is True
        assert settings.database_host == "db.example.test"
        assert settings.database_port == 5433
        assert settings.database_password == "p@ss:/?#[word]"
        assert settings.database_sslmode == "require"
    finally:
        env.get_settings.cache_clear()
