from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select, desc
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models.user import User
from app.models.patient import PatientProfile
from app.models.medical_history import MedicalHistory
from app.schemas.medical_history import (
    MedicalHistoryCreate,
    MedicalHistoryUpdate,
    MedicalHistoryResponse,
)
from app.auth.dependencies import get_current_user

router = APIRouter(prefix="/api/medical-history", tags=["Medical History"])


@router.post("", response_model=MedicalHistoryResponse, status_code=status.HTTP_201_CREATED)
@router.post("/", response_model=MedicalHistoryResponse, status_code=status.HTTP_201_CREATED)
async def create_medical_history(
    payload: MedicalHistoryCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Add a medical history record."""
    if current_user.role == "patient":
        if not current_user.patient_profile:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Patient profile not found")
        patient_id = current_user.patient_profile.id
    else:
        if not payload.patient_id:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="patient_id is required")
        patient_id = payload.patient_id

    # Verify patient exists by profile ID or user ID
    pat = (
        await db.execute(select(PatientProfile).where(PatientProfile.id == patient_id))
    ).scalar_one_or_none()
    if not pat:
        pat = (
            await db.execute(select(PatientProfile).where(PatientProfile.user_id == patient_id))
        ).scalar_one_or_none()
    if not pat:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient not found")

    target_patient_id = pat.id
    c_name = payload.condition_name or payload.condition or "Medical Condition"

    entry = MedicalHistory(
        patient_id=target_patient_id,
        condition_name=c_name,
        diagnosis_date=payload.diagnosis_date,
        status=payload.status or "active",
        treatment=payload.treatment,
        notes=payload.notes,
    )
    db.add(entry)
    await db.flush()
    return entry


@router.get("/patient/{patient_id}", response_model=List[MedicalHistoryResponse])
async def get_patient_medical_history(
    patient_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Retrieve all medical history entries for a given patient with authorization check."""
    if current_user.role == "patient":
        if not current_user.patient_profile:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Patient profile not found")
        # Patient can access using either their user ID or patient profile ID
        if patient_id not in (current_user.id, current_user.patient_profile.id):
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Cannot access other patient's medical history")
        pat = current_user.patient_profile
    else:
        # Doctor or Admin: lookup by profile ID first, then user ID
        pat = (
            await db.execute(select(PatientProfile).where(PatientProfile.id == patient_id))
        ).scalar_one_or_none()
        if not pat:
            pat = (
                await db.execute(select(PatientProfile).where(PatientProfile.user_id == patient_id))
            ).scalar_one_or_none()
        if not pat:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient not found")

        if current_user.role == "doctor":
            if not current_user.doctor_profile or (pat.assigned_doctor_id != current_user.doctor_profile.id):
                raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized to access unassigned patient's history")

    stmt = select(MedicalHistory).where(MedicalHistory.patient_id == pat.id).order_by(desc(MedicalHistory.created_at))
    result = await db.execute(stmt)
    return list(result.scalars().all())


@router.put("/{entry_id}", response_model=MedicalHistoryResponse)
async def update_medical_history(
    entry_id: int,
    payload: MedicalHistoryUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Update an existing medical history entry."""
    stmt = select(MedicalHistory).where(MedicalHistory.id == entry_id)
    entry = (await db.execute(stmt)).scalar_one_or_none()
    if not entry:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Medical history entry not found")

    # Patient can only update their own history
    if current_user.role == "patient":
        if not current_user.patient_profile or entry.patient_id != current_user.patient_profile.id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized")

    update_dict = payload.model_dump(exclude_unset=True)
    if "condition" in update_dict and "condition_name" not in update_dict:
        update_dict["condition_name"] = update_dict.pop("condition")

    for field, val in update_dict.items():
        if hasattr(entry, field):
            setattr(entry, field, val)

    await db.flush()
    return entry
