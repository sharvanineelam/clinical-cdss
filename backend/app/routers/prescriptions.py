import json
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select, desc
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models.user import User
from app.models.patient import PatientProfile
from app.models.prescription import Prescription
from app.schemas.prescription import (
    PrescriptionCreate,
    PrescriptionResponse,
)
from app.auth.dependencies import get_current_user, require_doctor

router = APIRouter(prefix="/api/prescriptions", tags=["Prescriptions"])


@router.post("", response_model=PrescriptionResponse, status_code=status.HTTP_201_CREATED)
@router.post("/", response_model=PrescriptionResponse, status_code=status.HTTP_201_CREATED)
async def create_prescription(
    payload: PrescriptionCreate,
    current_user: User = Depends(require_doctor),
    db: AsyncSession = Depends(get_db),
):
    """Doctor creates a new prescription for a patient."""
    doctor = current_user.doctor_profile
    if not doctor:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Doctor profile not found")

    # Verify patient exists
    pat = (await db.execute(select(PatientProfile).where(PatientProfile.id == payload.patient_id))).scalar_one_or_none()
    if not pat:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient not found")

    # Serialize medications list to JSON string
    meds_json = json.dumps([item.model_dump() for item in payload.medications])

    prescription = Prescription(
        patient_id=payload.patient_id,
        doctor_id=doctor.id,
        consultation_id=payload.consultation_id,
        medications=meds_json,
        diagnosis=payload.diagnosis,
        notes=payload.notes,
        is_active=True,
    )
    db.add(prescription)
    await db.flush()
    return prescription


@router.get("", response_model=List[PrescriptionResponse])
@router.get("/", response_model=List[PrescriptionResponse])
async def list_prescriptions(
    active_only: Optional[bool] = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """List prescriptions filtered by user role:

    - Patient: only own prescriptions
    - Doctor: only prescriptions created by doctor
    - Admin: all prescriptions
    """
    stmt = select(Prescription).order_by(desc(Prescription.created_at))

    if current_user.role == "patient":
        if not current_user.patient_profile:
            return []
        stmt = stmt.where(Prescription.patient_id == current_user.patient_profile.id)
    elif current_user.role == "doctor":
        if not current_user.doctor_profile:
            return []
        stmt = stmt.where(Prescription.doctor_id == current_user.doctor_profile.id)

    if active_only is not None:
        stmt = stmt.where(Prescription.is_active == active_only)

    result = await db.execute(stmt)
    return list(result.scalars().all())


@router.get("/patient/{patient_id}", response_model=List[PrescriptionResponse])
async def get_patient_prescriptions(
    patient_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get all prescriptions for a specific patient."""
    # Patient verification
    pat = (await db.execute(select(PatientProfile).where(PatientProfile.id == patient_id))).scalar_one_or_none()
    if not pat:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient not found")

    if current_user.role == "patient" and pat.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Cannot access other patient's prescriptions")
    if current_user.role == "doctor":
        if not current_user.doctor_profile:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Doctor profile required")

    stmt = (
        select(Prescription)
        .where(Prescription.patient_id == patient_id)
        .order_by(desc(Prescription.created_at))
    )
    result = await db.execute(stmt)
    return list(result.scalars().all())


@router.get("/{prescription_id}", response_model=PrescriptionResponse)
async def get_prescription_detail(
    prescription_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Retrieve detailed prescription information with authorization checks."""
    stmt = select(Prescription).where(Prescription.id == prescription_id)
    prescription = (await db.execute(stmt)).scalar_one_or_none()
    if not prescription:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Prescription not found")

    if current_user.role == "patient":
        if not current_user.patient_profile or prescription.patient_id != current_user.patient_profile.id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized")
    elif current_user.role == "doctor":
        if not current_user.doctor_profile or prescription.doctor_id != current_user.doctor_profile.id:
            # Also allow if assigned to patient
            pat_stmt = select(PatientProfile).where(PatientProfile.id == prescription.patient_id)
            patient = (await db.execute(pat_stmt)).scalar_one_or_none()
            if not patient or patient.assigned_doctor_id != current_user.doctor_profile.id:
                raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized")

    return prescription
