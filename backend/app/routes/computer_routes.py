"""Ferramentas locais de observação, sem controle de entrada."""

from fastapi import APIRouter, HTTPException

from app.services.screen_capture_service import ScreenCaptureError, capture_screen

router = APIRouter(prefix="/api/computer", tags=["computer"])


@router.get("/screenshot")
async def screenshot() -> dict[str, str]:
    try:
        return {"dataUrl": await capture_screen()}
    except ScreenCaptureError as error:
        raise HTTPException(status_code=503, detail=str(error)) from error
