"""Transforma Markdown em texto falável e divide respostas longas."""

from __future__ import annotations

import re
import unicodedata

MAX_CHUNK_CHARACTERS = 1_200


def clean_text_for_speech(text: str) -> str:
    text = re.sub(r"```[\s\S]*?```", " código omitido. ", text)
    text = re.sub(r"`[^`]+`", " código. ", text)
    text = re.sub(r"!\[([^]]*)\]\([^)]+\)", r"\1", text)
    text = re.sub(r"\[([^]]+)\]\([^)]+\)", r"\1", text)
    text = re.sub(r"https?://\S+|www\.\S+", " link. ", text)
    text = re.sub(r"^\s*\|.*\|\s*$", " tabela omitida. ", text, flags=re.MULTILINE)
    text = re.sub(r"^\s*[-*_]{3,}\s*$", " ", text, flags=re.MULTILINE)
    text = re.sub(r"^\s{0,3}(?:#{1,6}|>|[-+*]|\d+[.)])\s*", "", text, flags=re.MULTILINE)
    text = re.sub(r"[*_~]", "", text)
    text = "".join(
        character
        for character in text
        if unicodedata.category(character) not in {"So", "Cs"}
    )
    text = re.sub(r"[^\w\sÀ-ÿ.,;:!?%€$R$@/()'\"+-]", " ", text)
    text = re.sub(r"\s+", " ", text).strip()
    return text


def split_text(text: str, limit: int = MAX_CHUNK_CHARACTERS) -> list[str]:
    cleaned = clean_text_for_speech(text)
    if not cleaned:
        return []
    sentences = re.split(r"(?<=[.!?;:])\s+", cleaned)
    chunks: list[str] = []
    current = ""
    for sentence in sentences:
        parts = [sentence[index : index + limit] for index in range(0, len(sentence), limit)]
        for part in parts:
            candidate = f"{current} {part}".strip()
            if current and len(candidate) > limit:
                chunks.append(current)
                current = part
            else:
                current = candidate
    if current:
        chunks.append(current)
    return chunks
