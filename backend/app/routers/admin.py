from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status, Query, Request
from sqlalchemy import select, func, desc
from sqlalchemy.orm import selectinload
from sqlalchemy.ext.asyncio import AsyncSession
import httpx

from app.config import settings
from app.database import get_db
from app.models.user import User
from app.models.doctor import DoctorProfile
from app.models.patient import PatientProfile
from app.models.appointment import Appointment
from app.models.prescription import Prescription
from app.models.consultation import Consultation
from app.models.report import MedicalReport
from app.models.knowledge_document import KnowledgeDocument
from app.models.audit_log import AuditLog
from app.schemas.user import UserResponse
from app.schemas.admin import (
    SystemStats,
    UserRoleUpdate,
    AuditLogResponse,
    AuditLogListResponse,
)
from app.auth.dependencies import require_admin
from app.services.audit import get_audit_logs, create_audit_log

router = APIRouter(prefix="/api/admin", tags=["Administration"])


@router.get("/stats", response_model=SystemStats)
async def get_system_stats(
    current_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    """Retrieve system-wide aggregated operational metrics (Admin only)."""
    users_cnt = (await db.execute(select(func.count(User.id)))).scalar_one()
    docs_cnt = (await db.execute(select(func.count(DoctorProfile.id)))).scalar_one()
    pats_cnt = (await db.execute(select(func.count(PatientProfile.id)))).scalar_one()
    appts_cnt = (await db.execute(select(func.count(Appointment.id)))).scalar_one()
    rx_cnt = (await db.execute(select(func.count(Prescription.id)))).scalar_one()
    cons_cnt = (await db.execute(select(func.count(Consultation.id)))).scalar_one()
    reps_cnt = (await db.execute(select(func.count(MedicalReport.id)))).scalar_one()
    k_docs_cnt = (await db.execute(select(func.count(KnowledgeDocument.id)))).scalar_one()

    return SystemStats(
        total_users=users_cnt,
        total_doctors=docs_cnt,
        total_patients=pats_cnt,
        total_appointments=appts_cnt,
        total_prescriptions=rx_cnt,
        total_consultations=cons_cnt,
        total_reports=reps_cnt,
        total_knowledge_documents=k_docs_cnt,
    )


@router.get("/users", response_model=List[UserResponse])
async def list_all_users(
    role: Optional[str] = None,
    is_active: Optional[bool] = None,
    current_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    """List all registered system users (Admin only)."""
    stmt = select(User).order_by(desc(User.created_at))

    if role:
        stmt = stmt.where(User.role == role)
    if is_active is not None:
        stmt = stmt.where(User.is_active == is_active)

    result = await db.execute(stmt)
    return list(result.scalars().all())


@router.put("/users/{user_id}/activate", response_model=UserResponse)
async def activate_user(
    user_id: int,
    request: Request,
    current_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    """Activate a user account."""
    stmt = select(User).where(User.id == user_id)
    user = (await db.execute(stmt)).scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    user.is_active = True
    await db.flush()

    client_ip = request.client.host if request.client else None
    await create_audit_log(
        db=db,
        user_id=current_user.id,
        action="USER_ACTIVATE",
        resource_type="User",
        resource_id=str(user.id),
        details=f"Admin activated user {user.email}",
        ip_address=client_ip,
    )

    await db.refresh(user)
    return user


@router.put("/users/{user_id}/deactivate", response_model=UserResponse)
async def deactivate_user(
    user_id: int,
    request: Request,
    current_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    """Deactivate a user account."""
    if user_id == current_user.id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Cannot deactivate own admin account")

    stmt = select(User).where(User.id == user_id)
    user = (await db.execute(stmt)).scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    user.is_active = False
    await db.flush()

    client_ip = request.client.host if request.client else None
    await create_audit_log(
        db=db,
        user_id=current_user.id,
        action="USER_DEACTIVATE",
        resource_type="User",
        resource_id=str(user.id),
        details=f"Admin deactivated user {user.email}",
        ip_address=client_ip,
    )

    await db.refresh(user)
    return user


@router.put("/users/{user_id}/role", response_model=UserResponse)
async def change_user_role(
    user_id: int,
    payload: UserRoleUpdate,
    request: Request,
    current_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    """Change a user's role and ensure corresponding profile structure exists."""
    allowed_roles = ["admin", "doctor", "patient"]
    if payload.role not in allowed_roles:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Role must be one of {', '.join(allowed_roles)}",
        )

    stmt = (
        select(User)
        .options(selectinload(User.doctor_profile), selectinload(User.patient_profile))
        .where(User.id == user_id)
    )
    user = (await db.execute(stmt)).scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    old_role = user.role
    user.role = payload.role

    # Initialize profiles if needed
    if payload.role == "patient" and not user.patient_profile:
        new_pat = PatientProfile(user_id=user.id)
        db.add(new_pat)
    elif payload.role == "doctor" and not user.doctor_profile:
        new_doc = DoctorProfile(
            user_id=user.id,
            specialization="General Practice",
            license_number=f"DOC-{user.id:04d}",
        )
        db.add(new_doc)

    await db.flush()

    client_ip = request.client.host if request.client else None
    await create_audit_log(
        db=db,
        user_id=current_user.id,
        action="USER_ROLE_CHANGE",
        resource_type="User",
        resource_id=str(user.id),
        details=f"Admin changed role of {user.email} from {old_role} to {payload.role}",
        ip_address=client_ip,
    )

    return user


@router.get("/audit-logs", response_model=AuditLogListResponse)
async def list_audit_logs(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=500),
    user_id: Optional[int] = None,
    action: Optional[str] = None,
    current_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    """Query paginated system audit trails."""
    total, logs = await get_audit_logs(
        db=db,
        skip=skip,
        limit=limit,
        user_id_filter=user_id,
        action_filter=action,
    )

    response_items = []
    for log in logs:
        user_email = log.user.email if log.user else None
        response_items.append(
            AuditLogResponse(
                id=log.id,
                user_id=log.user_id,
                action=log.action,
                resource_type=log.resource_type,
                resource_id=log.resource_id,
                details=log.details,
                ip_address=log.ip_address,
                timestamp=log.timestamp,
                user_email=user_email,
            )
        )

    return AuditLogListResponse(total=total, items=response_items)


@router.get("/ai-status")
async def get_ai_status(current_user: User = Depends(require_admin)):
    """Administrative diagnostics for LLM and Vector Store connectivity."""
    llm_connected = False
    try:
        async with httpx.AsyncClient(timeout=2.0) as client:
            res = await client.get(f"{settings.LLM_BASE_URL}/api/version")
            if res.status_code == 200:
                llm_connected = True
    except Exception:
        llm_connected = False

    return {
        "provider": settings.LLM_PROVIDER,
        "model": settings.LLM_MODEL,
        "endpoint": settings.LLM_BASE_URL,
        "is_online": llm_connected,
        "embedding_model": settings.EMBEDDING_MODEL,
        "vector_persist_dir": settings.CHROMA_PERSIST_DIR,
        "ocr_enabled": settings.OCR_ENABLED,
    }
