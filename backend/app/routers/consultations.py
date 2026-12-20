from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy import select, desc
from sqlalchemy.orm import selectinload
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models.user import User
from app.models.consultation import Consultation
from app.models.patient import PatientProfile
from app.schemas.consultation import (
    ConsultationCreate,
    ConsultationResponse,
    ConsultationUpdate,
)
from app.auth.dependencies import get_current_user, require_doctor

router = APIRouter(prefix="/api/consultations", tags=["Consultations"])


@router.post("", response_model=ConsultationResponse, status_code=status.HTTP_201_CREATED)
@router.post("/", response_model=ConsultationResponse, status_code=status.HTTP_201_CREATED)
async def create_consultation(
    payload: ConsultationCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Create a new consultation session."""
    if current_user.role == "patient":
        if not current_user.patient_profile:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Patient profile does not exist")
        patient_id = current_user.patient_profile.id
        doctor_id = payload.doctor_id or current_user.patient_profile.assigned_doctor_id
    elif current_user.role == "doctor":
        if not current_user.doctor_profile:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Doctor profile does not exist")
        if not payload.patient_id:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="patient_id is required")
        patient_id = payload.patient_id
        doctor_id = current_user.doctor_profile.id
    else:  # Admin
        if not payload.patient_id:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="patient_id is required")
        patient_id = payload.patient_id
        doctor_id = payload.doctor_id

    # Verify patient exists
    pat = (await db.execute(select(PatientProfile).where(PatientProfile.id == patient_id))).scalar_one_or_none()
    if not pat:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient not found")

    new_consultation = Consultation(
        patient_id=patient_id,
        doctor_id=doctor_id,
        symptoms=payload.symptoms,
        status="pending",
    )
    db.add(new_consultation)
    await db.flush()
    return new_consultation


@router.get("", response_model=List[ConsultationResponse])
@router.get("/", response_model=List[ConsultationResponse])
async def list_consultations(
    status_filter: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """List consultations filtered by user role:

    - Patient: only own consultations
    - Doctor: consultations assigned to doctor
    - Admin: all consultations
    """
    stmt = select(Consultation).order_by(desc(Consultation.created_at))

    if current_user.role == "patient":
        if not current_user.patient_profile:
            return []
        stmt = stmt.where(Consultation.patient_id == current_user.patient_profile.id)
    elif current_user.role == "doctor":
        if not current_user.doctor_profile:
            return []
        stmt = stmt.where(Consultation.doctor_id == current_user.doctor_profile.id)

    if status_filter:
        stmt = stmt.where(Consultation.status == status_filter)

    result = await db.execute(stmt)
    return list(result.scalars().all())


@router.get("/{consultation_id}", response_model=ConsultationResponse)
async def get_consultation(
    consultation_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Retrieve consultation detail with role-based authorization check."""
    stmt = select(Consultation).where(Consultation.id == consultation_id)
    consultation = (await db.execute(stmt)).scalar_one_or_none()
    if not consultation:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Consultation not found")

    if current_user.role == "patient":
        if not current_user.patient_profile or consultation.patient_id != current_user.patient_profile.id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized")
    elif current_user.role == "doctor":
        if not current_user.doctor_profile or (consultation.doctor_id and consultation.doctor_id != current_user.doctor_profile.id):
            # Check if doctor is assigned to this patient
            pat = (await db.execute(select(PatientProfile).where(PatientProfile.id == consultation.patient_id))).scalar_one_or_none()
            if not pat or pat.assigned_doctor_id != current_user.doctor_profile.id:
                raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized")

    return consultation


@router.put("/{consultation_id}", response_model=ConsultationResponse)
async def update_consultation_notes(
    consultation_id: int,
    payload: ConsultationUpdate,
    current_user: User = Depends(require_doctor),
    db: AsyncSession = Depends(get_db),
):
    """Doctor updates clinical notes or status for a consultation."""
    stmt = select(Consultation).where(Consultation.id == consultation_id)
    consultation = (await db.execute(stmt)).scalar_one_or_none()
    if not consultation:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Consultation not found")

    for field, val in payload.model_dump(exclude_unset=True).items():
        setattr(consultation, field, val)

    await db.flush()
    return consultation


@router.get("/{consultation_id}/summary")
async def generate_consultation_summary(
    consultation_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Generate a structured clinical summary for a consultation."""
    stmt = (
        select(Consultation)
        .options(
            selectinload(Consultation.patient).selectinload(PatientProfile.user),
            selectinload(Consultation.doctor).selectinload(DoctorProfile.user),
            selectinload(Consultation.prescriptions),
        )
        .where(Consultation.id == consultation_id)
    )
    consultation = (await db.execute(stmt)).scalar_one_or_none()
    if not consultation:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Consultation not found")

    patient_name = consultation.patient.user.full_name if consultation.patient and consultation.patient.user else "Unknown Patient"
    doctor_name = consultation.doctor.user.full_name if consultation.doctor and consultation.doctor.user else "Unassigned"

    summary_text = (
        f"================ CLINICAL CONSULTATION SUMMARY ================\n"
        f"Consultation ID: {consultation.id}\n"
        f"Date: {consultation.created_at.strftime('%Y-%m-%d %H:%M:%S')}\n"
        f"Patient: {patient_name} (ID: {consultation.patient_id})\n"
        f"Physician: Dr. {doctor_name}\n"
        f"Status: {consultation.status.upper()}\n"
        f"--------------------------------------------------------------\n"
        f"PRESENTING SYMPTOMS:\n{consultation.symptoms}\n\n"
        f"CLINICAL FINDINGS & NOTES:\n{consultation.clinical_notes or 'No physician notes recorded yet.'}\n\n"
        f"AI CLINICAL DECISION SUPPORT ANALYSIS:\n{consultation.ai_recommendation or 'No CDSS analysis performed.'}\n"
        f"==============================================================\n"
    )

    return {
        "consultation_id": consultation.id,
        "patient_id": consultation.patient_id,
        "patient_name": patient_name,
        "doctor_name": doctor_name,
        "status": consultation.status,
        "created_at": consultation.created_at,
        "summary_text": summary_text,
    }
