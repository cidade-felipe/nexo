"""Idiomas disponíveis para as experiências de texto e voz do NEXO."""

from typing import Final

SUPPORTED_LANGUAGES: Final[dict[str, str]] = {
    "pt-BR": "Brazilian Portuguese",
    "en-US": "English (United States)",
    "es-ES": "Spanish (Spain)",
    "fr-FR": "French (France)",
    "de-DE": "German (Germany)",
    "ja-JP": "Japanese",
    "zh-CN": "Simplified Chinese (Mandarin)",
    "ko-KR": "Korean",
    "tr-TR": "Turkish",
    "ar-EG": "Egyptian Arabic",
}

LIVE_VOICES: Final[dict[str, str]] = {
    "pt-BR": "tempo",
    "en-US": "meridian",
    "es-ES": "lino",
    "fr-FR": "sillage",
    "de-DE": "flitz",
    "ja-JP": "shida",
    "zh-CN": "tanyang",
    "ko-KR": "sandeul",
    "tr-TR": "orkun",
    "ar-EG": "nader",
}

OPENAI_REALTIME_VOICES: Final[frozenset[str]] = frozenset({
    "alloy", "ash", "ballad", "coral", "echo", "sage", "shimmer", "verse", "marin", "cedar",
})


def select_live_voice(language: str, configured_voice: str, model: str) -> str:
    if model.lower().startswith("gpt-realtime-2.1"):
        candidate = configured_voice.strip().lower()
        return candidate if candidate in OPENAI_REALTIME_VOICES else "ash"
    return LIVE_VOICES.get(language, configured_voice)

AZURE_SPEECH_VOICES: Final[dict[str, str]] = {
    "en-US": "en-US-GuyNeural",
    "es-ES": "es-ES-AlvaroNeural",
    "fr-FR": "fr-FR-HenriNeural",
    "de-DE": "de-DE-ConradNeural",
    "ja-JP": "ja-JP-KeitaNeural",
    "zh-CN": "zh-CN-YunxiNeural",
    "ko-KR": "ko-KR-InJoonNeural",
    "tr-TR": "tr-TR-AhmetNeural",
    "ar-EG": "ar-EG-ShakirNeural",
}
