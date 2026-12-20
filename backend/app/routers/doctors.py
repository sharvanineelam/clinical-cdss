from typing import List, Dict, Any, Optional
from datetime import datetime, date
from fastapi import APIRouter, Depends, HTTPException, status, Query, Body
from pydantic import BaseModel
from sqlalchemy import select, func, or_, desc
from sqlalchemy.orm import selectinload
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models.user import User
from app.models.doctor import DoctorProfile
from app.models.patient import PatientProfile
from app.models.appointment import Appointment
from app.models.consultation import Consultation
from app.models.prescription import Prescription
from app.schemas.doctor import DoctorProfileResponse, DoctorProfileUpdate
from app.schemas.patient import PatientProfileResponse
from app.schemas.appointment import AppointmentResponse
from app.auth.dependencies import get_current_user, require_doctor, require_admin

router = APIRouter(prefix="/api/doctors", tags=["Doctors"])


class AssignPatientRequest(BaseModel):
    doctor_id: int


@router.get("", response_model=List[DoctorProfileResponse])
@router.get("/", response_model=List[DoctorProfileResponse])
async def list_doctors(
    specialization: Optional[str] = Query(None),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """List all active doctors (available to doctors, patients, and admins)."""
    stmt = (
        select(DoctorProfile)
        .options(selectinload(DoctorProfile.user))
        .join(User, DoctorProfile.user_id == User.id)
        .where(User.is_active == True)
    )
    if specialization:
        stmt = stmt.where(DoctorProfile.specialization.ilike(f"%{specialization}%"))

    result = await db.execute(stmt)
    return list(result.scalars().all())


def _doctor_patient_filter(doctor_id: int):
    """Patients explicitly assigned to doctor OR having an active (non-cancelled) appointment/consultation."""
    active_appt_patients = select(Appointment.patient_id).where(
        Appointment.doctor_id == doctor_id,
        Appointment.status != "cancelled",
    )
    cons_patients = select(Consultation.patient_id).where(
        Consultation.doctor_id == doctor_id,
    )
    return or_(
        PatientProfile.assigned_doctor_id == doctor_id,
        PatientProfile.id.in_(active_appt_patients),
        PatientProfile.id.in_(cons_patients),
    )


@router.get("/dashboard", response_model=Dict[str, Any])
async def get_doctor_dashboard(
    current_user: User = Depends(require_doctor),
    db: AsyncSession = Depends(get_db),
):
    """Doctor dashboard stats: assigned patients, today's appointments, pending consultations, and recent records."""
    doctor = current_user.doctor_profile
    if not doctor:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Doctor profile not found")

    d_id = doctor.id
    today_local = datetime.now().date()

    # Count distinct assigned / active-appointment patients
    patients_stmt = select(func.count(func.distinct(PatientProfile.id))).where(
        _doctor_patient_filter(d_id)
    )
    assigned_patients = (await db.execute(patients_stmt)).scalar_one()

    # Count today's active (non-cancelled) appointments
    today_stmt = select(func.count(Appointment.id)).where(
        Appointment.doctor_id == d_id,
        Appointment.status != "cancelled",
        func.date(Appointment.appointment_date) == today_local,
    )
    today_appointments = (await db.execute(today_stmt)).scalar_one()

    # Count scheduled appointments overall
    scheduled_stmt = select(func.count(Appointment.id)).where(
        Appointment.doctor_id == d_id,
        Appointment.status == "scheduled",
    )
    scheduled_appointments = (await db.execute(scheduled_stmt)).scalar_one()

    # Count pending consultations
    pending_cons_stmt = select(func.count(Consultation.id)).where(
        Consultation.doctor_id == d_id,
        Consultation.status == "pending",
    )
    pending_consultations = (await db.execute(pending_cons_stmt)).scalar_one()

    # Active prescriptions issued
    prescriptions_stmt = select(func.count(Prescription.id)).where(
        Prescription.doctor_id == d_id,
        Prescription.is_active == True,
    )
    active_prescriptions = (await db.execute(prescriptions_stmt)).scalar_one()

    # Recent & upcoming non-cancelled appointments
    recent_appts_stmt = (
        select(Appointment)
        .options(
            selectinload(Appointment.patient).selectinload(PatientProfile.user),
            selectinload(Appointment.doctor).selectinload(DoctorProfile.user),
        )
        .where(
            Appointment.doctor_id == d_id,
            Appointment.status != "cancelled",
        )
        .order_by(desc(Appointment.appointment_date))
        .limit(10)
    )
    recent_appts_rows = list((await db.execute(recent_appts_stmt)).scalars().all())
    recent_appointments = [
        AppointmentResponse.model_validate(a).model_dump() for a in recent_appts_rows
    ]

    # Recent consultations
    recent_cons_stmt = (
        select(Consultation)
        .options(selectinload(Consultation.patient).selectinload(PatientProfile.user))
        .where(Consultation.doctor_id == d_id)
        .order_by(desc(Consultation.created_at))
        .limit(5)
    )
    recent_cons_rows = list((await db.execute(recent_cons_stmt)).scalars().all())
    recent_consultations = [
        {
            "id": c.id,
            "patient_id": c.patient_id,
            "patient_name": c.patient.user.full_name if c.patient and c.patient.user else f"Patient #{c.patient_id}",
            "symptoms": c.symptoms,
            "status": c.status,
            "created_at": c.created_at,
        }
        for c in recent_cons_rows
    ]

    return {
        # Frontend DoctorDashboard expected keys
        "total_patients": assigned_patients,
        "today_appointments": today_appointments,
        "pending_consultations": pending_consultations,
        "active_prescriptions": active_prescriptions,
        "recent_appointments": recent_appointments,
        "recent_consultations": recent_consultations,
        # Legacy compatibility keys
        "assigned_patients_count": assigned_patients,
        "scheduled_appointments_count": scheduled_appointments,
        "pending_consultations_count": pending_consultations,
        "total_prescriptions_issued": active_prescriptions,
    }


@router.get("/patients", response_model=List[PatientProfileResponse])
async def get_doctor_assigned_patients(
    current_user: User = Depends(require_doctor),
    db: AsyncSession = Depends(get_db),
):
    """Get list of patients assigned to or having active appointments with the authenticated doctor."""
    doctor = current_user.doctor_profile
    if not doctor:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Doctor profile not found")

    stmt = (
        select(PatientProfile)
        .options(selectinload(PatientProfile.user))
        .where(_doctor_patient_filter(doctor.id))
        .distinct()
    )
    result = await db.execute(stmt)
    return list(result.scalars().all())


@router.get("/profile", response_model=DoctorProfileResponse)
async def get_doctor_profile(
    current_user: User = Depends(require_doctor),
    db: AsyncSession = Depends(get_db),
):
    """Retrieve the authenticated doctor's full profile including credentials and contact."""
    stmt = (
        select(DoctorProfile)
        .options(selectinload(DoctorProfile.user))
        .where(DoctorProfile.user_id == current_user.id)
    )
    doctor = (await db.execute(stmt)).scalar_one_or_none()
    if not doctor:
        doctor = DoctorProfile(
            user_id=current_user.id,
            specialization="General Practice",
            license_number=f"DOC-{current_user.id}",
        )
        db.add(doctor)
        await db.flush()
        stmt = (
            select(DoctorProfile)
            .options(selectinload(DoctorProfile.user))
            .where(DoctorProfile.user_id == current_user.id)
        )
        doctor = (await db.execute(stmt)).scalar_one()
    return doctor


@router.put("/profile", response_model=DoctorProfileResponse)
async def update_doctor_profile(
    profile_data: DoctorProfileUpdate,
    current_user: User = Depends(require_doctor),
    db: AsyncSession = Depends(get_db),
):
    """Update doctor's own credentials, contact info, and name."""
    stmt = (
        select(DoctorProfile)
        .options(selectinload(DoctorProfile.user))
        .where(DoctorProfile.user_id == current_user.id)
    )
    doctor = (await db.execute(stmt)).scalar_one_or_none()
    if not doctor:
        doctor = DoctorProfile(
            user_id=current_user.id,
            specialization="General Practice",
            license_number=f"DOC-{current_user.id}",
        )
        db.add(doctor)
        await db.flush()

    data_dict = profile_data.model_dump(exclude_unset=True)

    # Persist practitioner name if provided
    if "full_name" in data_dict and data_dict["full_name"]:
        clean_name = data_dict.pop("full_name").strip()
        if clean_name:
            current_user.full_name = clean_name

    # Handle experience years field alias
    if "experience_years" in data_dict:
        exp_years = data_dict.pop("experience_years")
        if "years_of_experience" not in data_dict or data_dict["years_of_experience"] is None:
            data_dict["years_of_experience"] = exp_years

    for field, value in data_dict.items():
        if hasattr(doctor, field) and field not in ("id", "user_id"):
            setattr(doctor, field, value)

    await db.flush()

    # Re-fetch with loaded relationships
    refreshed_stmt = (
        select(DoctorProfile)
        .options(selectinload(DoctorProfile.user))
        .where(DoctorProfile.id == doctor.id)
    )
    refreshed_doc = (await db.execute(refreshed_stmt)).scalar_one()
    return refreshed_doc


@router.get("/{doctor_id}", response_model=DoctorProfileResponse)
async def get_doctor_detail(
    doctor_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get doctor profile detail by ID."""
    stmt = (
        select(DoctorProfile)
        .options(selectinload(DoctorProfile.user))
        .where(DoctorProfile.id == doctor_id)
    )
    doctor = (await db.execute(stmt)).scalar_one_or_none()
    if not doctor:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Doctor not found")
    return doctor


@router.post("/patients/{patient_id}/assign")
async def assign_patient_to_doctor(
    patient_id: int,
    payload: AssignPatientRequest,
    current_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    """Admin assigns a patient to a specified doctor."""
    # Check patient exists
    p_stmt = select(PatientProfile).where(PatientProfile.id == patient_id)
    patient = (await db.execute(p_stmt)).scalar_one_or_none()
    if not patient:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient not found")

    # Check doctor exists
    d_stmt = select(DoctorProfile).where(DoctorProfile.id == payload.doctor_id)
    doctor = (await db.execute(d_stmt)).scalar_one_or_none()
    if not doctor:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Doctor not found")

    patient.assigned_doctor_id = doctor.id
    await db.flush()

    return {
        "message": "Patient successfully assigned to doctor",
        "patient_id": patient.id,
        "doctor_id": doctor.id,
    }
