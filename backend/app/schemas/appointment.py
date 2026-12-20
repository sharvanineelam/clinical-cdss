from datetime import datetime
from typing import Optional, Any
from pydantic import BaseModel, ConfigDict, model_validator
from app.schemas.patient import PatientProfileResponse
from app.schemas.doctor import DoctorProfileResponse


class AppointmentBase(BaseModel):
    doctor_id: int
    appointment_date: datetime
    reason: str
    notes: Optional[str] = None


class AppointmentCreate(AppointmentBase):
    patient_id: Optional[int] = None


class AppointmentUpdate(BaseModel):
    appointment_date: Optional[datetime] = None
    status: Optional[str] = None
    reason: Optional[str] = None
    notes: Optional[str] = None


class AppointmentResponse(BaseModel):
    id: int
    patient_id: int
    doctor_id: int
    doctor_name: Optional[str] = None
    patient_name: Optional[str] = None
    appointment_date: datetime
    status: str
    reason: str
    notes: Optional[str] = None
    created_at: datetime
    patient: Optional[PatientProfileResponse] = None
    doctor: Optional[DoctorProfileResponse] = None

    model_config = ConfigDict(from_attributes=True)

    @model_validator(mode="before")
    @classmethod
    def populate_names(cls, v: Any) -> Any:
        if isinstance(v, dict):
            return v
        v_dict = getattr(v, "__dict__", {})
        doc = v_dict.get("doctor")
        pat = v_dict.get("patient")
        doc_user = getattr(doc, "__dict__", {}).get("user") if doc else None
        pat_user = getattr(pat, "__dict__", {}).get("user") if pat else None
        return {
            "id": v.id,
            "patient_id": v.patient_id,
            "doctor_id": v.doctor_id,
            "doctor_name": doc_user.full_name if doc_user else None,
            "patient_name": pat_user.full_name if pat_user else None,
            "appointment_date": v.appointment_date,
            "status": v.status,
            "reason": v.reason,
            "notes": v.notes,
            "created_at": v.created_at,
            "patient": pat,
            "doctor": doc,
        }
