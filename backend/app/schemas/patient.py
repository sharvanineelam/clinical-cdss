from datetime import date
from typing import Optional, Any
from pydantic import BaseModel, ConfigDict, model_validator
from app.schemas.user import UserResponse


class PatientProfileBase(BaseModel):
    date_of_birth: Optional[date] = None
    gender: Optional[str] = None
    blood_group: Optional[str] = None
    phone: Optional[str] = None
    address: Optional[str] = None
    emergency_contact: Optional[str] = None
    emergency_phone: Optional[str] = None
    allergies: Optional[str] = None
    assigned_doctor_id: Optional[int] = None


class PatientProfileCreate(PatientProfileBase):
    pass


class PatientProfileUpdate(BaseModel):
    full_name: Optional[str] = None
    date_of_birth: Optional[date] = None
    gender: Optional[str] = None
    blood_group: Optional[str] = None
    phone: Optional[str] = None
    address: Optional[str] = None
    emergency_contact: Optional[str] = None
    emergency_phone: Optional[str] = None
    allergies: Optional[str] = None
    assigned_doctor_id: Optional[int] = None


class PatientProfileResponse(PatientProfileBase):
    id: int
    user_id: int
    full_name: Optional[str] = None
    email: Optional[str] = None
    user: Optional[UserResponse] = None

    model_config = ConfigDict(from_attributes=True)

    @model_validator(mode="before")
    @classmethod
    def populate_user_fields(cls, v: Any) -> Any:
        if isinstance(v, dict):
            return v
        v_dict = getattr(v, "__dict__", {})
        u = v_dict.get("user")
        return {
            "id": v.id,
            "user_id": v.user_id,
            "full_name": u.full_name if u else None,
            "email": u.email if u else None,
            "date_of_birth": v.date_of_birth,
            "gender": v.gender,
            "blood_group": v.blood_group,
            "phone": v.phone,
            "address": v.address,
            "emergency_contact": v.emergency_contact,
            "emergency_phone": v.emergency_phone,
            "allergies": v.allergies,
            "assigned_doctor_id": v.assigned_doctor_id,
            "user": u,
        }


class PatientSearchQuery(BaseModel):
    search: str
