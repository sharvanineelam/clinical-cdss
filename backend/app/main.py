import os
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.database import init_db
from app.routers import (
    auth_router,
    patients_router,
    doctors_router,
    admin_router,
    appointments_router,
    medical_history_router,
    prescriptions_router,
    consultations_router,
    reports_router,
    knowledge_router,
    cdss_router,
    health_router,
)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifespan context manager for startup and shutdown events."""
    # Startup: Ensure necessary directories exist
    os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
    os.makedirs(os.path.join(settings.UPLOAD_DIR, "knowledge"), exist_ok=True)
    os.makedirs(settings.CHROMA_PERSIST_DIR, exist_ok=True)

    # Initialize database tables
    await init_db()

    yield

    # Shutdown logic (if any)


app = FastAPI(
    title="Clinical Decision Support System (CDSS) API",
    description="Intelligent, evidence-based clinical decision support backend API.",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)

# Configure CORS
origins = settings.CORS_ORIGINS if isinstance(settings.CORS_ORIGINS, list) else [str(settings.CORS_ORIGINS)]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins if origins else ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register All Routers
app.include_router(auth_router)
app.include_router(patients_router)
app.include_router(doctors_router)
app.include_router(admin_router)
app.include_router(appointments_router)
app.include_router(medical_history_router)
app.include_router(prescriptions_router)
app.include_router(consultations_router)
app.include_router(reports_router)
app.include_router(knowledge_router)
app.include_router(cdss_router)
app.include_router(health_router)


@app.get("/")
async def root():
    """Root entry point returning service identification and documentation links."""
    return {
        "service": "Clinical Decision Support System (CDSS) API",
        "version": "1.0.0",
        "status": "online",
        "documentation": "/docs",
        "openapi_spec": "/openapi.json",
        "health_endpoint": "/api/health",
    }
