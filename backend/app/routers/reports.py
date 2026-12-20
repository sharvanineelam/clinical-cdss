import os
import uuid
import aiofiles
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File, Form
from fastapi.responses import FileResponse
from sqlalchemy import select, desc
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.database import get_db
from app.models.user import User
from app.models.patient import PatientProfile
from app.models.report import MedicalReport
from app.schemas.report import ReportResponse, ReportListResponse
from app.auth.dependencies import get_current_user, require_admin
from app.utils.validators import validate_file_type, validate_file_size
from app.services.report_processor import process_report

router = APIRouter(prefix="/api/reports", tags=["Medical Reports"])


@router.post("/upload", response_model=ReportResponse, status_code=status.HTTP_201_CREATED)
async def upload_report(
    file: UploadFile = File(...),
    report_type: str = Form("Lab Report"),
    patient_id: Optional[int] = Form(None),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Upload a medical PDF report, extract text, and index report details."""
    if current_user.role == "patient":
        if not current_user.patient_profile:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Patient profile not found")
        target_patient_id = current_user.patient_profile.id
    elif current_user.role in ("doctor", "admin"):
        if not patient_id:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="patient_id is required")
        target_patient_id = patient_id
    else:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized")

    # Verify patient exists
    pat = (await db.execute(select(PatientProfile).where(PatientProfile.id == target_patient_id))).scalar_one_or_none()
    if not pat:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient not found")

    # Validate file type
    if not validate_file_type(file.filename or "", [".pdf"]):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid file type. Only PDF documents are supported.",
        )

    # Read content and validate size
    content = await file.read()
    file_size = len(content)
    if not validate_file_size(file_size, settings.MAX_UPLOAD_SIZE):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"File size exceeds maximum permitted limit of {settings.MAX_UPLOAD_SIZE} bytes.",
        )

    # Ensure upload directory exists
    os.makedirs(settings.UPLOAD_DIR, exist_ok=True)

    # Save file with unique name
    unique_suffix = uuid.uuid4().hex[:8]
    safe_filename = f"{unique_suffix}_{os.path.basename(file.filename or 'report.pdf')}"
    destination_path = os.path.join(settings.UPLOAD_DIR, safe_filename)

    async with aiofiles.open(destination_path, "wb") as f:
        await f.write(content)

    new_report = MedicalReport(
        patient_id=target_patient_id,
        file_name=file.filename or "report.pdf",
        file_path=os.path.abspath(destination_path),
        file_size=file_size,
        report_type=report_type,
        status="uploaded",
    )
    db.add(new_report)
    await db.flush()

    # Process PDF text extraction
    processed_report = await process_report(db, new_report.id)
    return processed_report or new_report


@router.get("", response_model=List[ReportResponse])
@router.get("/", response_model=List[ReportResponse])
async def list_reports(
    patient_id: Optional[int] = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """List medical reports filtered by user role:

    - Patient: only own reports
    - Doctor: reports of assigned patients or specified patient
    - Admin: all reports
    """
    stmt = select(MedicalReport).order_by(desc(MedicalReport.upload_date))

    if current_user.role == "patient":
        if not current_user.patient_profile:
            return []
        stmt = stmt.where(MedicalReport.patient_id == current_user.patient_profile.id)
    elif current_user.role == "doctor":
        if patient_id:
            stmt = stmt.where(MedicalReport.patient_id == patient_id)
        else:
            if not current_user.doctor_profile:
                return []
            stmt = stmt.join(PatientProfile, MedicalReport.patient_id == PatientProfile.id).where(
                PatientProfile.assigned_doctor_id == current_user.doctor_profile.id
            )
    elif patient_id:
        stmt = stmt.where(MedicalReport.patient_id == patient_id)

    result = await db.execute(stmt)
    return list(result.scalars().all())


@router.get("/{report_id}", response_model=ReportResponse)
async def get_report_detail(
    report_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get report metadata and extracted text."""
    stmt = select(MedicalReport).where(MedicalReport.id == report_id)
    report = (await db.execute(stmt)).scalar_one_or_none()
    if not report:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Report not found")

    if current_user.role == "patient":
        if not current_user.patient_profile or report.patient_id != current_user.patient_profile.id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized")

    return report


@router.get("/{report_id}/download")
async def download_report_file(
    report_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Download the original report PDF file."""
    stmt = select(MedicalReport).where(MedicalReport.id == report_id)
    report = (await db.execute(stmt)).scalar_one_or_none()
    if not report:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Report not found")

    if current_user.role == "patient":
        if not current_user.patient_profile or report.patient_id != current_user.patient_profile.id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized")

    if not os.path.exists(report.file_path):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="File on disk not found")

    return FileResponse(
        path=report.file_path,
        filename=report.file_name,
        media_type="application/pdf",
    )


@router.delete("/{report_id}")
async def delete_report(
    report_id: int,
    current_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    """Admin-only deletion of a medical report."""
    stmt = select(MedicalReport).where(MedicalReport.id == report_id)
    report = (await db.execute(stmt)).scalar_one_or_none()
    if not report:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Report not found")

    if os.path.exists(report.file_path):
        try:
            os.remove(report.file_path)
        except OSError:
            pass

    await db.delete(report)
    await db.flush()
    return {"message": "Report deleted successfully", "id": report_id}
