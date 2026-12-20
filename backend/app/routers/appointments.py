from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select, desc
from sqlalchemy.orm import selectinload
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models.user import User
from app.models.appointment import Appointment
from app.models.patient import PatientProfile
from app.models.doctor import DoctorProfile
from app.schemas.appointment import (
    AppointmentCreate,
    AppointmentUpdate,
    AppointmentResponse,
)
from app.auth.dependencies import get_current_user

router = APIRouter(prefix="/api/appointments", tags=["Appointments"])


def appointment_options():
    return [
        selectinload(Appointment.patient).selectinload(PatientProfile.user),
        selectinload(Appointment.doctor).selectinload(DoctorProfile.user),
    ]


@router.post("", response_model=AppointmentResponse, status_code=status.HTTP_201_CREATED)
@router.post("/", response_model=AppointmentResponse, status_code=status.HTTP_201_CREATED)
async def create_appointment(
    payload: AppointmentCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Create a new appointment. Patients schedule for themselves; doctors/admins can schedule for specified patients."""
    if current_user.role == "patient":
        if not current_user.patient_profile:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Patient profile does not exist")
        patient_id = current_user.patient_profile.id
        doctor_id = payload.doctor_id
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

    # Verify doctor exists and is active
    doc = (
        await db.execute(
            select(DoctorProfile)
            .options(selectinload(DoctorProfile.user))
            .where(DoctorProfile.id == doctor_id)
        )
    ).scalar_one_or_none()
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Doctor not found")
    if doc.user and not doc.user.is_active:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Selected doctor is not active")

    # Verify patient exists
    pat = (await db.execute(select(PatientProfile).where(PatientProfile.id == patient_id))).scalar_one_or_none()
    if not pat:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient not found")

    new_appointment = Appointment(
        patient_id=patient_id,
        doctor_id=doctor_id,
        appointment_date=payload.appointment_date,
        reason=payload.reason,
        notes=payload.notes,
        status="scheduled",
    )
    db.add(new_appointment)
    if pat.assigned_doctor_id is None:
        pat.assigned_doctor_id = doctor_id
    await db.flush()

    # Re-fetch with relationships loaded
    stmt = (
        select(Appointment)
        .options(*appointment_options())
        .where(Appointment.id == new_appointment.id)
    )
    res = await db.execute(stmt)
    return res.scalar_one()


@router.get("", response_model=List[AppointmentResponse])
@router.get("/", response_model=List[AppointmentResponse])
async def list_appointments(
    status_filter: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """List appointments filtered by user role:

    - Patient: only own appointments
    - Doctor: only appointments assigned to doctor
    - Admin: all appointments
    """
    stmt = select(Appointment).options(*appointment_options()).order_by(desc(Appointment.appointment_date))

    if current_user.role == "patient":
        if not current_user.patient_profile:
            return []
        stmt = stmt.where(Appointment.patient_id == current_user.patient_profile.id)
    elif current_user.role == "doctor":
        if not current_user.doctor_profile:
            return []
        stmt = stmt.where(Appointment.doctor_id == current_user.doctor_profile.id)

    if status_filter:
        stmt = stmt.where(Appointment.status == status_filter)

    result = await db.execute(stmt)
    return list(result.scalars().all())


@router.get("/{appointment_id}", response_model=AppointmentResponse)
async def get_appointment(
    appointment_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get appointment detail by ID with authorization checks."""
    stmt = (
        select(Appointment)
        .options(*appointment_options())
        .where(Appointment.id == appointment_id)
    )
    appointment = (await db.execute(stmt)).scalar_one_or_none()
    if not appointment:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Appointment not found")

    if current_user.role == "patient" and appointment.patient_id != (current_user.patient_profile.id if current_user.patient_profile else None):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized to view this appointment")
    if current_user.role == "doctor" and appointment.doctor_id != (current_user.doctor_profile.id if current_user.doctor_profile else None):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized to view this appointment")

    return appointment


@router.put("/{appointment_id}", response_model=AppointmentResponse)
async def update_appointment(
    appointment_id: int,
    payload: AppointmentUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Update appointment details or status."""
    stmt = (
        select(Appointment)
        .options(*appointment_options())
        .where(Appointment.id == appointment_id)
    )
    appointment = (await db.execute(stmt)).scalar_one_or_none()
    if not appointment:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Appointment not found")

    # Patient can only update their own appointment (e.g. reschedule or cancel)
    if current_user.role == "patient" and appointment.patient_id != (current_user.patient_profile.id if current_user.patient_profile else None):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized")
    if current_user.role == "doctor" and appointment.doctor_id != (current_user.doctor_profile.id if current_user.doctor_profile else None):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized")

    for field, val in payload.model_dump(exclude_unset=True).items():
        setattr(appointment, field, val)

    await db.flush()
    return appointment


@router.delete("/{appointment_id}")
async def cancel_appointment(
    appointment_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Cancel an appointment."""
    stmt = select(Appointment).where(Appointment.id == appointment_id)
    appointment = (await db.execute(stmt)).scalar_one_or_none()
    if not appointment:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Appointment not found")

    if current_user.role == "patient" and appointment.patient_id != (current_user.patient_profile.id if current_user.patient_profile else None):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized to cancel this appointment")
    if current_user.role == "doctor" and appointment.doctor_id != (current_user.doctor_profile.id if current_user.doctor_profile else None):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized to cancel this appointment")

    appointment.status = "cancelled"
    await db.flush()
    return {"message": "Appointment cancelled successfully", "id": appointment_id}
