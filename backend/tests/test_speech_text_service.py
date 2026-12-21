from app.services.speech_text_service import clean_text_for_speech, split_text


def test_clean_text_removes_markdown_code_links_and_emoji():
    text = "# Olá 👋\nVeja [o guia](https://example.com). ```python\nprint('segredo')\n```"
    cleaned = clean_text_for_speech(text)
    assert "Olá" in cleaned
    assert "o guia" in cleaned
    assert "código omitido" in cleaned
    assert "https" not in cleaned
    assert "print" not in cleaned
    assert "👋" not in cleaned


def test_split_text_respects_limit_and_preserves_content():
    chunks = split_text("Primeira frase. " + "palavra " * 100, limit=80)
    assert len(chunks) > 1
    assert all(0 < len(chunk) <= 80 for chunk in chunks)


def test_empty_visual_content_returns_no_chunks():
    assert split_text("```python\nx = 1\n```") == ["código omitido."]
    assert split_text("😀🚀") == []
