"""Configuração do backend carregada exclusivamente do ``.env`` da raiz."""

from __future__ import annotations

import logging
import os
import re
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from urllib.parse import urlparse, urlunparse

from dotenv import load_dotenv

from app.config.languages import OPENAI_REALTIME_VOICES

LOGGER = logging.getLogger(__name__)
ROOT_DIR = Path(__file__).resolve().parents[3]
ENV_PATH = ROOT_DIR / ".env"
DEFAULT_PROSODY = {"pitch": "-15%", "range": "-40%", "rate": "-5%"}
DEFAULT_SPEECH_ROBOTICITY = 70
PROSODY_PATTERN = re.compile(r"^[+-]?\d+(?:\.\d+)?%$")
PLACEHOLDER_MARKERS = (
    "sua_chave",
    "sua-chave",
    "sua_regiao",
    "sua-regiao",
    "your-key",
    "your_key",
    "your-region",
    "your_region",
    "nome-do-deployment",
    "aqui",
    "<",
    ">",
)


def is_configured_value(value: str) -> bool:
    normalized = value.strip().lower()
    return bool(normalized) and not any(marker in normalized for marker in PLACEHOLDER_MARKERS)


def _prosody_value(name: str) -> str:
    value = os.getenv(f"AZURE_SPEECH_{name.upper()}", DEFAULT_PROSODY[name]).strip()
    if not PROSODY_PATTERN.fullmatch(value):
        LOGGER.warning("Valor de prosódia inválido em AZURE_SPEECH_%s; usando o padrão.", name.upper())
        return DEFAULT_PROSODY[name]
    return value


def normalize_azure_openai_endpoint(value: str) -> str:
    endpoint = value.strip().rstrip("/")
    if not endpoint:
        return ""
    parsed = urlparse(endpoint)
    if parsed.scheme != "https" or not parsed.netloc:
        raise ValueError("AZURE_OPENAI_ENDPOINT deve ser uma URL HTTPS válida.")
    # Os endpoints copiados do Foundry podem trazer caminhos auxiliares como
    # ``/api``. A API v1 usa sempre a raiz do recurso + ``/openai/v1/``.
    return urlunparse((parsed.scheme, parsed.netloc, "/openai/v1/", "", "", ""))


@dataclass(frozen=True, slots=True)
class Settings:
    ai_provider: str
    ai_model: str
    ai_max_output_tokens: int
    azure_openai_api_key: str
    azure_openai_endpoint: str
    azure_openai_api_version: str
    azure_speech_key: str
    azure_speech_region: str
    azure_speech_voice: str
    azure_speech_language: str
    azure_speech_pitch: str
    azure_speech_range: str
    azure_speech_rate: str
    port: int
    frontend_url: str
    azure_speech_enabled: bool = False
    azure_speech_roboticity: int = DEFAULT_SPEECH_ROBOTICITY
    ai_timeout_seconds: float = 60.0
    speech_timeout_seconds: float = 30.0
    azure_voicelive_endpoint: str = ""
    azure_voicelive_api_key: str = ""
    azure_voicelive_model: str = "gpt-realtime-2.1"
    azure_voicelive_api_version: str = "v1"
    azure_voicelive_voice: str = "ash"
    azure_openai_image_api_key: str = ""
    azure_openai_image_endpoint: str = ""
    azure_openai_image_model: str = "gpt-image-2.6-sunburst"
    azure_fal_video_api_key: str = ""
    azure_fal_video_endpoint: str = ""
    azure_fal_video_model: str = "Fal-LTX-2.5-Pro"
    database_url: str = ""
    database_host: str = ""
    database_port: int = 5432
    database_name: str = ""
    database_user: str = ""
    database_password: str = ""
    database_sslmode: str = "prefer"

    @property
    def ai_configured(self) -> bool:
        return all(
            is_configured_value(value)
            for value in (self.ai_model, self.azure_openai_api_key, self.azure_openai_endpoint)
        )

    @property
    def tts_configured(self) -> bool:
        return self.azure_speech_enabled and all(
            is_configured_value(value)
            for value in (self.azure_speech_key, self.azure_speech_region)
        )

    @property
    def speech_recognition_configured(self) -> bool:
        return all(
            is_configured_value(value)
            for value in (self.azure_speech_key, self.azure_speech_region)
        )

    @property
    def voicelive_configured(self) -> bool:
        return all(is_configured_value(value) for value in (
            self.azure_voicelive_endpoint, self.azure_voicelive_api_key, self.azure_voicelive_model,
        ))

    @property
    def image_generation_configured(self) -> bool:
        return all(is_configured_value(value) for value in (
            self.azure_openai_image_api_key,
            self.azure_openai_image_endpoint,
            self.azure_openai_image_model,
        ))

    @property
    def video_generation_configured(self) -> bool:
        return all(is_configured_value(value) for value in (
            self.azure_fal_video_api_key,
            self.azure_fal_video_endpoint,
            self.azure_fal_video_model,
        ))

    @property
    def database_configured(self) -> bool:
        if all(is_configured_value(value) for value in (self.database_host, self.database_name, self.database_user)):
            return 1 <= self.database_port <= 65_535
        return self.database_url.startswith(("postgres://", "postgresql://"))


def _positive_int(name: str, default: int) -> int:
    try:
        value = int(os.getenv(name, str(default)))
        return value if value > 0 else default
    except ValueError:
        LOGGER.warning("Valor inválido em %s; usando %s.", name, default)
        return default


def _bounded_int(name: str, default: int, minimum: int, maximum: int) -> int:
    try:
        value = int(os.getenv(name, str(default)))
        if minimum <= value <= maximum:
            return value
    except ValueError:
        pass
    LOGGER.warning("Valor inválido em %s; usando %s.", name, default)
    return default


def _boolean(name: str, default: bool = False) -> bool:
    value = os.getenv(name)
    if value is None:
        return default
    return value.strip().lower() in {"1", "true", "yes", "on"}


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    # A raiz é a fonte de configuração do NEXO. Sobrescrever valores antigos
    # do ambiente evita que um processo iniciado antes de editar o `.env`
    # permaneça com o Voice Live marcado como indisponível.
    load_dotenv(ENV_PATH, override=True)
    try:
        endpoint = normalize_azure_openai_endpoint(os.getenv("AZURE_OPENAI_ENDPOINT", ""))
    except ValueError as error:
        LOGGER.warning("%s", error)
        endpoint = ""
    image_endpoint_value = os.getenv("AZURE_OPENAI_IMAGE_ENDPOINT", "").strip()
    try:
        image_endpoint = normalize_azure_openai_endpoint(image_endpoint_value) if image_endpoint_value else endpoint
    except ValueError:
        LOGGER.warning("AZURE_OPENAI_IMAGE_ENDPOINT deve ser uma URL HTTPS válida.")
        image_endpoint = ""
    fal_endpoint_value = os.getenv("AZURE_FAL_VIDEO_ENDPOINT", "").strip().rstrip("/")
    try:
        fal_endpoint = _normalize_foundry_resource_endpoint(fal_endpoint_value) if fal_endpoint_value else ""
    except ValueError:
        LOGGER.warning("AZURE_FAL_VIDEO_ENDPOINT deve ser uma URL HTTPS válida.")
        fal_endpoint = ""
    voicelive_model = os.getenv("AZURE_VOICELIVE_MODEL", "").strip()
    if not voicelive_model or voicelive_model == "gpt-realtime":
        voicelive_model = "gpt-live-1.2"
    voicelive_voice = os.getenv("AZURE_VOICELIVE_VOICE", "ash").strip().lower()
    if voicelive_model.lower().startswith("gpt-realtime-2.1"):
        if voicelive_voice not in OPENAI_REALTIME_VOICES:
            LOGGER.warning("Voz inválida para gpt-realtime-2.1 em AZURE_VOICELIVE_VOICE; usando ash.")
            voicelive_voice = "ash"
    elif voicelive_voice in {"marin", "pt-br-antonioneural"}:
        voicelive_voice = "tempo"
    voicelive_key = os.getenv("AZURE_VOICELIVE_API_KEY", "").strip()
    voicelive_endpoint = os.getenv("AZURE_VOICELIVE_ENDPOINT", "").strip().rstrip("/")
    return Settings(
        ai_provider=os.getenv("AI_PROVIDER", "azure_openai").strip().lower(),
        ai_model=os.getenv("AI_MODEL", "").strip(),
        ai_max_output_tokens=_positive_int("AI_MAX_OUTPUT_TOKENS", 800),
        azure_openai_api_key=os.getenv("AZURE_OPENAI_API_KEY", "").strip(),
        azure_openai_endpoint=endpoint,
        azure_openai_api_version=os.getenv("AZURE_OPENAI_API_VERSION", "").strip(),
        azure_speech_key=os.getenv("AZURE_SPEECH_KEY", "").strip(),
        azure_speech_region=os.getenv("AZURE_SPEECH_REGION", "").strip(),
        azure_speech_voice=os.getenv("AZURE_SPEECH_VOICE", "pt-BR-AntonioNeural").strip(),
        azure_speech_language=os.getenv("AZURE_SPEECH_LANGUAGE", "pt-BR").strip(),
        azure_speech_pitch=_prosody_value("pitch"),
        azure_speech_range=_prosody_value("range"),
        azure_speech_rate=_prosody_value("rate"),
        port=_positive_int("PORT", 3000),
        frontend_url=os.getenv("FRONTEND_URL", "http://localhost:5173").strip(),
        azure_speech_enabled=_boolean("AZURE_SPEECH_ENABLED"),
        azure_speech_roboticity=_bounded_int("AZURE_SPEECH_ROBOTICITY", DEFAULT_SPEECH_ROBOTICITY, 0, 100),
        # As credenciais da conversa ao vivo são independentes das credenciais
        # de chat, mesmo quando ambos os serviços usam um endpoint OpenAI.
        azure_voicelive_endpoint=voicelive_endpoint,
        azure_voicelive_api_key=voicelive_key,
        azure_voicelive_model=voicelive_model,
        azure_voicelive_api_version=os.getenv("AZURE_VOICELIVE_API_VERSION", "v1").strip(),
        azure_voicelive_voice=voicelive_voice,
        azure_openai_image_api_key=os.getenv("AZURE_OPENAI_IMAGE_API_KEY", "").strip() or os.getenv("AZURE_OPENAI_API_KEY", "").strip(),
        azure_openai_image_endpoint=image_endpoint,
        azure_openai_image_model=os.getenv("AZURE_OPENAI_IMAGE_MODEL", "gpt-image-2.6-sunburst").strip(),
        azure_fal_video_api_key=os.getenv("AZURE_FAL_VIDEO_API_KEY", "").strip(),
        azure_fal_video_endpoint=fal_endpoint,
        azure_fal_video_model=os.getenv("AZURE_FAL_VIDEO_MODEL", "Fal-LTX-2.5-Pro").strip(),
        database_url=os.getenv("DATABASE_URL", "").strip(),
        database_host=os.getenv("DATABASE_HOST", "").strip(),
        database_port=_bounded_int("DATABASE_PORT", 5432, 1, 65_535),
        database_name=os.getenv("DATABASE_NAME", "").strip(),
        database_user=os.getenv("DATABASE_USER", "").strip(),
        database_password=os.getenv("DATABASE_PASSWORD", ""),
        database_sslmode=os.getenv("DATABASE_SSLMODE", "prefer").strip().lower(),
    )


def _normalize_foundry_resource_endpoint(value: str) -> str:
    parsed = urlparse(value)
    if parsed.scheme != "https" or not parsed.netloc:
        raise ValueError("AZURE_FAL_VIDEO_ENDPOINT deve ser uma URL HTTPS válida.")
    if not (parsed.hostname or "").lower().endswith(".services.ai.azure.com"):
        raise ValueError("AZURE_FAL_VIDEO_ENDPOINT deve usar o host do recurso Foundry, terminado em .services.ai.azure.com.")
    return urlunparse((parsed.scheme, parsed.netloc, "", "", "", "")).rstrip("/")
