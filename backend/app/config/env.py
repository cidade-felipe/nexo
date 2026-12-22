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

LOGGER = logging.getLogger(__name__)
ROOT_DIR = Path(__file__).resolve().parents[3]
ENV_PATH = ROOT_DIR / ".env"
DEFAULT_PROSODY = {"pitch": "-15%", "range": "-40%", "rate": "-5%"}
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
    ai_timeout_seconds: float = 60.0
    speech_timeout_seconds: float = 30.0
    azure_voicelive_endpoint: str = ""
    azure_voicelive_api_key: str = ""
    azure_voicelive_model: str = "gpt-realtime"
    azure_voicelive_api_version: str = "2026-07-15"
    azure_voicelive_voice: str = "pt-BR-AntonioNeural"
    nvidia_api_key: str = ""
    nvidia_api_base_url: str = "https://integrate.api.nvidia.com/v1"
    nvidia_model: str = "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning"

    @property
    def ai_configured(self) -> bool:
        if self.ai_provider == "nvidia_nim":
            return is_configured_value(self.nvidia_api_key)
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
    def voicelive_configured(self) -> bool:
        return all(is_configured_value(value) for value in (
            self.azure_voicelive_endpoint, self.azure_voicelive_api_key, self.azure_voicelive_model,
        ))


def _positive_int(name: str, default: int) -> int:
    try:
        value = int(os.getenv(name, str(default)))
        return value if value > 0 else default
    except ValueError:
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
        azure_voicelive_endpoint=os.getenv("AZURE_VOICELIVE_ENDPOINT", "").strip().rstrip("/"),
        azure_voicelive_api_key=os.getenv("AZURE_VOICELIVE_API_KEY", "").strip(),
        azure_voicelive_model=os.getenv("AZURE_VOICELIVE_MODEL", "gpt-realtime").strip(),
        azure_voicelive_api_version=os.getenv("AZURE_VOICELIVE_API_VERSION", "2026-07-15").strip(),
        azure_voicelive_voice=os.getenv("AZURE_VOICELIVE_VOICE", "pt-BR-AntonioNeural").strip(),
        nvidia_api_key=os.getenv("NVIDIA_API_KEY", "").strip(),
        nvidia_api_base_url=os.getenv("NVIDIA_API_BASE_URL", "https://integrate.api.nvidia.com/v1").strip().rstrip("/"),
        nvidia_model=os.getenv("NVIDIA_MODEL", "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning").strip(),
    )
