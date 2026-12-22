"""Captura somente leitura da tela local do computador do backend."""

import asyncio
import base64
from io import BytesIO

class ScreenCaptureError(Exception):
    pass


def _capture() -> str:
    try:
        from PIL import ImageGrab
    except ImportError as error:
        raise ScreenCaptureError("A captura de tela requer o pacote Pillow.") from error
    # Captura o desktop virtual inteiro para incluir o monitor onde a janela
    # do navegador está, mesmo quando não é o monitor principal.
    image = ImageGrab.grab(all_screens=True)
    image.thumbnail((1920, 1080))
    buffer = BytesIO()
    image.convert("RGB").save(buffer, format="JPEG", quality=75, optimize=True)
    return "data:image/jpeg;base64," + base64.b64encode(buffer.getvalue()).decode("ascii")


async def capture_screen() -> str:
    try:
        return await asyncio.to_thread(_capture)
    except ScreenCaptureError:
        raise
    except Exception as error:
        raise ScreenCaptureError(f"Não foi possível capturar a tela: {error}") from error
