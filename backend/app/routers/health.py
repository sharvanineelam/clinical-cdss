import os
from datetime import datetime, timezone
import httpx
from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.database import get_db

router = APIRouter(prefix="/api", tags=["System Health"])


@router.get("/health")
async def health_check(db: AsyncSession = Depends(get_db)):
    """Comprehensive system health endpoint checking database, vector storage, and AI service."""
    # 1. Database check
    db_status = "connected"
    try:
        await db.execute(text("SELECT 1"))
    except Exception as exc:
        db_status = f"unhealthy: {str(exc)}"

    # 2. Chroma storage check
    chroma_status = "ready"
    if not os.path.exists(settings.CHROMA_PERSIST_DIR):
        try:
            os.makedirs(settings.CHROMA_PERSIST_DIR, exist_ok=True)
            chroma_status = "initialized"
        except Exception as exc:
            chroma_status = f"error: {str(exc)}"

    # 3. LLM connectivity check
    llm_status = "offline"
    try:
        async with httpx.AsyncClient(timeout=1.5) as client:
            res = await client.get(f"{settings.LLM_BASE_URL}/api/version")
            if res.status_code == 200:
                llm_status = "online"
    except Exception:
        llm_status = "offline"

    overall_status = "ok" if db_status == "connected" else "degraded"

    return {
        "status": overall_status,
        "database": db_status,
        "vector_store": chroma_status,
        "llm_service": llm_status,
        "llm_provider": settings.LLM_PROVIDER,
        "model": settings.LLM_MODEL,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }
