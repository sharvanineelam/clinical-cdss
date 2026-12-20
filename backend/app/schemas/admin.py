from datetime import datetime
from typing import Optional, List, Dict, Any
from pydantic import BaseModel, ConfigDict
from app.schemas.user import UserResponse
from app.schemas.doctor import DoctorProfileResponse
from app.schemas.patient import PatientProfileResponse


class SystemStats(BaseModel):
    total_users: int
    total_doctors: int
    total_patients: int
    total_appointments: int
    total_prescriptions: int
    total_consultations: int
    total_reports: int
    total_knowledge_documents: int


class UserManagement(BaseModel):
    user: UserResponse
    doctor_profile: Optional[DoctorProfileResponse] = None
    patient_profile: Optional[PatientProfileResponse] = None

    model_config = ConfigDict(from_attributes=True)


class UserRoleUpdate(BaseModel):
    role: str


class AuditLogResponse(BaseModel):
    id: int
    user_id: Optional[int] = None
    action: str
    resource_type: str
    resource_id: Optional[str] = None
    details: Optional[str] = None
    ip_address: Optional[str] = None
    timestamp: datetime
    user_email: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)


class AuditLogListResponse(BaseModel):
    total: int
    items: List[AuditLogResponse]
