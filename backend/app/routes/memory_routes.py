"""CRUD da memória pessoal aprovada pelo usuário."""

from fastapi import APIRouter, HTTPException

from app.schemas.memory import MemoryInput
from app.services.voice_live_store import create_memory, delete_memory, list_memories, update_memory

router = APIRouter(prefix="/api/memories", tags=["memory"])


@router.get("")
async def memories() -> dict[str, list[dict[str, object]]]:
    return {"memories": list_memories()}


@router.post("", status_code=201)
async def add_memory(payload: MemoryInput) -> dict[str, object]:
    return create_memory(payload.category, payload.content)


@router.patch("/{memory_id}")
async def edit_memory(memory_id: int, payload: MemoryInput) -> dict[str, object]:
    if memory_id < 1:
        raise HTTPException(status_code=404, detail="Memória não encontrada.")
    result = update_memory(memory_id, payload.category, payload.content)
    if result is None:
        raise HTTPException(status_code=404, detail="Memória não encontrada.")
    return result


@router.delete("/{memory_id}", status_code=204)
async def forget_memory(memory_id: int) -> None:
    if memory_id < 1 or not delete_memory(memory_id):
        raise HTTPException(status_code=404, detail="Memória não encontrada.")
