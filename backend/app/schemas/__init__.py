from app.schemas.user import (
    UserBase,
    UserCreate,
    UserLogin,
    UserUpdate,
    UserResponse,
    Token,
    TokenData,
)
from app.schemas.doctor import (
    DoctorProfileBase,
    DoctorProfileCreate,
    DoctorProfileUpdate,
    DoctorProfileResponse,
)
from app.schemas.patient import (
    PatientProfileBase,
    PatientProfileCreate,
    PatientProfileUpdate,
    PatientProfileResponse,
    PatientSearchQuery,
)
from app.schemas.appointment import (
    AppointmentBase,
    AppointmentCreate,
    AppointmentUpdate,
    AppointmentResponse,
)
from app.schemas.medical_history import (
    MedicalHistoryBase,
    MedicalHistoryCreate,
    MedicalHistoryUpdate,
    MedicalHistoryResponse,
)
from app.schemas.report import (
    ReportResponse,
    ReportListResponse,
)
from app.schemas.prescription import (
    MedicationItem,
    PrescriptionCreate,
    PrescriptionUpdate,
    PrescriptionResponse,
)
from app.schemas.consultation import (
    ConsultationBase,
    ConsultationCreate,
    ConsultationUpdate,
    ConsultationResponse,
    CDSSRequest,
    CDSSResponse,
)
from app.schemas.knowledge import (
    KnowledgeDocumentResponse,
    KnowledgeDocumentListResponse,
)
from app.schemas.admin import (
    SystemStats,
    UserManagement,
    UserRoleUpdate,
    AuditLogResponse,
    AuditLogListResponse,
)

__all__ = [
    "UserBase",
    "UserCreate",
    "UserLogin",
    "UserUpdate",
    "UserResponse",
    "Token",
    "TokenData",
    "DoctorProfileBase",
    "DoctorProfileCreate",
    "DoctorProfileUpdate",
    "DoctorProfileResponse",
    "PatientProfileBase",
    "PatientProfileCreate",
    "PatientProfileUpdate",
    "PatientProfileResponse",
    "PatientSearchQuery",
    "AppointmentBase",
    "AppointmentCreate",
    "AppointmentUpdate",
    "AppointmentResponse",
    "MedicalHistoryBase",
    "MedicalHistoryCreate",
    "MedicalHistoryUpdate",
    "MedicalHistoryResponse",
    "ReportResponse",
    "ReportListResponse",
    "MedicationItem",
    "PrescriptionCreate",
    "PrescriptionUpdate",
    "PrescriptionResponse",
    "ConsultationBase",
    "ConsultationCreate",
    "ConsultationUpdate",
    "ConsultationResponse",
    "CDSSRequest",
    "CDSSResponse",
    "KnowledgeDocumentResponse",
    "KnowledgeDocumentListResponse",
    "SystemStats",
    "UserManagement",
    "UserRoleUpdate",
    "AuditLogResponse",
    "AuditLogListResponse",
]
