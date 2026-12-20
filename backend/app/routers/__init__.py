from app.routers.auth import router as auth_router
from app.routers.patients import router as patients_router
from app.routers.doctors import router as doctors_router
from app.routers.appointments import router as appointments_router
from app.routers.medical_history import router as medical_history_router
from app.routers.prescriptions import router as prescriptions_router
from app.routers.consultations import router as consultations_router
from app.routers.reports import router as reports_router
from app.routers.knowledge import router as knowledge_router
from app.routers.cdss import router as cdss_router
from app.routers.health import router as health_router
from app.routers.admin import router as admin_router

__all__ = [
    "auth_router",
    "patients_router",
    "doctors_router",
    "appointments_router",
    "medical_history_router",
    "prescriptions_router",
    "consultations_router",
    "reports_router",
    "knowledge_router",
    "cdss_router",
    "health_router",
    "admin_router",
]
