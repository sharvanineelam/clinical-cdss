import json
from typing import List, Dict, Any, Optional
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy import select, func, desc, or_
from sqlalchemy.orm import selectinload
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models.user import User
from app.models.patient import PatientProfile
from app.models.doctor import DoctorProfile
from app.models.appointment import Appointment
from app.models.medical_history import MedicalHistory
from app.models.prescription import Prescription
from app.models.report import MedicalReport
from app.models.consultation import Consultation
from app.schemas.patient import (
    PatientProfileResponse,
    PatientProfileUpdate,
)
from app.schemas.consultation import ConsultationCreate, ConsultationResponse
from app.auth.dependencies import get_current_user, require_patient
from app.agents.runner import get_agent_runner

router = APIRouter(prefix="/api/patients", tags=["Patients"])


@router.get("", response_model=List[PatientProfileResponse])
@router.get("/", response_model=List[PatientProfileResponse])
async def list_patients(
    search: Optional[str] = Query(None),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """List patients based on current user role:

    - Admin: all patients
    - Doctor: assigned patients
    - Patient: only own profile
    """
    stmt = (
        select(PatientProfile)
        .options(selectinload(PatientProfile.user))
        .join(User, PatientProfile.user_id == User.id)
    )

    if current_user.role == "patient":
        stmt = stmt.where(PatientProfile.user_id == current_user.id)
    elif current_user.role == "doctor":
        if not current_user.doctor_profile:
            return []
        d_id = current_user.doctor_profile.id
        active_appt_patients = select(Appointment.patient_id).where(
            Appointment.doctor_id == d_id,
            Appointment.status != "cancelled",
        )
        stmt = stmt.where(
            or_(
                PatientProfile.assigned_doctor_id == d_id,
                PatientProfile.id.in_(active_appt_patients),
            )
        ).distinct()
    # Admin sees all

    if search:
        search_pattern = f"%{search}%"
        stmt = stmt.where(
            (User.full_name.ilike(search_pattern)) |
            (User.email.ilike(search_pattern)) |
            (PatientProfile.phone.ilike(search_pattern))
        )

    result = await db.execute(stmt)
    return list(result.scalars().all())


@router.get("/dashboard", response_model=Dict[str, Any])
async def get_patient_dashboard(
    current_user: User = Depends(require_patient),
    db: AsyncSession = Depends(get_db),
):
    """Patient dashboard statistics: counts of appointments, history, prescriptions, reports."""
    patient = current_user.patient_profile
    if not patient:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient profile not found")

    p_id = patient.id

    # Appointments stats
    total_appts_stmt = select(func.count(Appointment.id)).where(Appointment.patient_id == p_id)
    upcoming_appts_stmt = select(func.count(Appointment.id)).where(
        Appointment.patient_id == p_id,
        Appointment.status == "scheduled",
    )
    total_appts = (await db.execute(total_appts_stmt)).scalar_one()
    upcoming_appts = (await db.execute(upcoming_appts_stmt)).scalar_one()

    # Active prescriptions
    prescriptions_stmt = select(func.count(Prescription.id)).where(
        Prescription.patient_id == p_id,
        Prescription.is_active == True,
    )
    active_prescriptions = (await db.execute(prescriptions_stmt)).scalar_one()

    # Reports count
    reports_stmt = select(func.count(MedicalReport.id)).where(MedicalReport.patient_id == p_id)
    total_reports = (await db.execute(reports_stmt)).scalar_one()

    # Medical histories count
    history_stmt = select(func.count(MedicalHistory.id)).where(MedicalHistory.patient_id == p_id)
    total_history = (await db.execute(history_stmt)).scalar_one()

    # Next upcoming appointment
    next_appt_stmt = (
        select(Appointment)
        .where(Appointment.patient_id == p_id, Appointment.status == "scheduled")
        .order_by(Appointment.appointment_date.asc())
        .limit(1)
    )
    next_appt = (await db.execute(next_appt_stmt)).scalar_one_or_none()

    return {
        "total_appointments": total_appts,
        "upcoming_appointments": upcoming_appts,
        "active_prescriptions": active_prescriptions,
        "total_reports": total_reports,
        "total_medical_conditions": total_history,
        "next_appointment": {
            "id": next_appt.id,
            "appointment_date": next_appt.appointment_date,
            "reason": next_appt.reason,
        } if next_appt else None,
    }


@router.get("/profile", response_model=PatientProfileResponse)
async def get_patient_profile(
    current_user: User = Depends(require_patient),
    db: AsyncSession = Depends(get_db),
):
    """Retrieve authenticated patient's profile details including emergency and medical tags."""
    stmt = (
        select(PatientProfile)
        .options(selectinload(PatientProfile.user))
        .where(PatientProfile.user_id == current_user.id)
    )
    patient = (await db.execute(stmt)).scalar_one_or_none()
    if not patient:
        patient = PatientProfile(user_id=current_user.id)
        db.add(patient)
        await db.flush()
        stmt = (
            select(PatientProfile)
            .options(selectinload(PatientProfile.user))
            .where(PatientProfile.user_id == current_user.id)
        )
        patient = (await db.execute(stmt)).scalar_one()
    return patient


@router.put("/profile", response_model=PatientProfileResponse)
async def update_patient_profile(
    profile_data: PatientProfileUpdate,
    current_user: User = Depends(require_patient),
    db: AsyncSession = Depends(get_db),
):
    """Update authenticated patient's own profile and name."""
    stmt = (
        select(PatientProfile)
        .options(selectinload(PatientProfile.user))
        .where(PatientProfile.user_id == current_user.id)
    )
    patient = (await db.execute(stmt)).scalar_one_or_none()
    if not patient:
        patient = PatientProfile(user_id=current_user.id)
        db.add(patient)
        await db.flush()

    data_dict = profile_data.model_dump(exclude_unset=True)

    # Persist patient legal name if provided
    if "full_name" in data_dict and data_dict["full_name"]:
        clean_name = data_dict.pop("full_name").strip()
        if clean_name:
            current_user.full_name = clean_name

    for field, value in data_dict.items():
        if field != "assigned_doctor_id" and hasattr(patient, field) and field not in ("id", "user_id"):
            setattr(patient, field, value)

    await db.flush()

    # Re-fetch with loaded relationships
    refreshed_stmt = (
        select(PatientProfile)
        .options(selectinload(PatientProfile.user))
        .where(PatientProfile.id == patient.id)
    )
    refreshed_patient = (await db.execute(refreshed_stmt)).scalar_one()
    return refreshed_patient


@router.post("/symptoms", response_model=ConsultationResponse, status_code=status.HTTP_201_CREATED)
async def submit_symptoms(
    consultation_in: ConsultationCreate,
    current_user: User = Depends(require_patient),
    db: AsyncSession = Depends(get_db),
):
    """Submit symptoms by patient to initiate consultation and trigger automated CDSS analysis."""
    # Ensure patient profile with medical history
    stmt = (
        select(PatientProfile)
        .options(
            selectinload(PatientProfile.user),
            selectinload(PatientProfile.medical_histories),
        )
        .where(PatientProfile.user_id == current_user.id)
    )
    patient = (await db.execute(stmt)).scalar_one_or_none()
    if not patient:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient profile not found")

    new_consultation = Consultation(
        patient_id=patient.id,
        doctor_id=patient.assigned_doctor_id,
        symptoms=consultation_in.symptoms,
        status="pending",
    )
    db.add(new_consultation)
    await db.flush()

    # Prepare patient context for agent runner
    conditions = [f"{h.condition_name} ({h.status})" for h in patient.medical_histories]
    patient_info = {
        "name": patient.user.full_name if patient.user else "Patient",
        "gender": patient.gender or "Unspecified",
        "blood_group": patient.blood_group or "Unknown",
        "allergies": patient.allergies or "None recorded",
        "medical_history": conditions,
        "reported_severity": consultation_in.severity or "moderate",
        "severity": consultation_in.severity or "moderate",
        "duration": consultation_in.duration or "1-3 days",
    }

    # Execute LangGraph Multi-Agent CDSS Workflow
    runner = get_agent_runner()
    agent_output = await runner.run(
        patient_id=patient.id,
        symptoms=consultation_in.symptoms,
        patient_info=patient_info,
        consultation_id=new_consultation.id,
    )

    # Extract structured recommendation and safety triage
    safety = agent_output.get("safety_assessment") or {}
    triage_level = safety.get("triage_level") or safety.get("urgency") or "routine"
    red_flags = safety.get("red_flags") or safety.get("warnings") or []
    if isinstance(red_flags, list):
        red_flags_str = "; ".join(red_flags) if red_flags else None
    else:
        red_flags_str = str(red_flags)

    summary_content = (
        agent_output.get("clinical_summary")
        or agent_output.get("clinical_analysis")
        or "CDSS assessment completed. Consultation queued for clinical review."
    )
    if isinstance(summary_content, dict):
        rec_text = (
            summary_content.get("narrative")
            or summary_content.get("summary")
            or summary_content.get("recommendation")
            or summary_content.get("analysis_text")
            or "CDSS assessment completed."
        )
    else:
        rec_text = str(summary_content)

    validated_info = agent_output.get("validated_info") or {}
    evidence_data = agent_output.get("retrieved_evidence") or {}
    chunks = evidence_data.get("chunks", []) if isinstance(evidence_data, dict) else []
    sources = evidence_data.get("sources", []) if isinstance(evidence_data, dict) else []
    workflow_data = agent_output.get("workflow_status") or []

    clinical_summary_dict = agent_output.get("clinical_summary") or {}
    clinical_analysis_dict = agent_output.get("clinical_analysis") or {}
    llm_used = bool(
        clinical_summary_dict.get("llm_used")
        or clinical_analysis_dict.get("llm_used")
        or False
    )

    pat_reported_sev = consultation_in.severity or validated_info.get("patient_reported_severity") or "moderate"
    sys_assessed_sev = validated_info.get("estimated_severity") or pat_reported_sev
    dur = consultation_in.duration or validated_info.get("duration") or "1-3 days"

    # Preliminary considerations text
    considerations_text = clinical_analysis_dict.get("analysis_text") or rec_text

    # Persist clean analysis back to consultation record
    new_consultation.ai_recommendation = rec_text
    new_consultation.ai_evidence = json.dumps(evidence_data) if not isinstance(evidence_data, str) else evidence_data
    new_consultation.agent_workflow_status = json.dumps(workflow_data) if not isinstance(workflow_data, str) else workflow_data
    await db.flush()
    await db.refresh(new_consultation)

    structured_analysis = {
        "patient_info": {
            "name": patient_info.get("name"),
            "gender": patient_info.get("gender"),
            "blood_group": patient_info.get("blood_group"),
            "allergies": patient_info.get("allergies"),
            "medical_history": patient_info.get("medical_history"),
        },
        "reported_symptoms": consultation_in.symptoms,
        "extracted_symptoms": validated_info.get("extracted_symptoms", [consultation_in.symptoms]),
        "duration": dur,
        "patient_reported_severity": pat_reported_sev,
        "system_assessed_severity": sys_assessed_sev,
        "triage_level": triage_level,
        "red_flags": red_flags if isinstance(red_flags, list) else ([red_flags] if red_flags else []),
        "red_flags_str": red_flags_str,
        "escalation_guidance": safety.get("escalation_guidance", "Standard clinical priority. Routine consultation recommended."),
        "preliminary_considerations": considerations_text,
        "recommended_next_steps": [
            "Schedule an appointment with a certified clinician for physical examination and diagnosis.",
            "Monitor symptoms closely; seek immediate care if you experience acute pain, shortness of breath, or dizziness.",
            "Stay well-hydrated, rest, and keep a log of symptom progression.",
        ] if triage_level != "emergency" else [
            "SEEK IMMEDIATE EMERGENCY MEDICAL CARE at the nearest emergency room or dial emergency services (911 / 112).",
            "Do NOT drive yourself if experiencing chest pressure, severe shortness of breath, or dizziness.",
            "Inform emergency personnel of all current medications, medical history, and allergies.",
        ],
        "evidence": evidence_data,
        "evidence_chunks": chunks,
        "evidence_sources": sources,
        "has_evidence": bool(chunks),
        "evidence_message": (
            f"Retrieved {len(chunks)} verified evidence chunk(s) from {len(sources)} clinical document(s)."
            if chunks else
            "No supporting documents were retrieved from the medical knowledge repository."
        ),
        "llm_used": llm_used,
        "llm_status": "online" if llm_used else "offline_fallback",
        "summary": rec_text,
        "recommendations": rec_text,
        "safety_assessment": safety,
        "workflow": workflow_data,
        "disclaimer": "This is an automated preliminary health assessment for informational and clinical decision support purposes only. It is NOT a definitive medical diagnosis. Consult a qualified physician for clinical evaluation.",
    }

    # Construct response model with populated analysis
    response_obj = ConsultationResponse.model_validate(new_consultation)
    response_obj.analysis = structured_analysis
    response_obj.cdss_result = structured_analysis
    return response_obj


@router.get("/{patient_id}", response_model=PatientProfileResponse)
async def get_patient_detail(
    patient_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get patient detail with authorization enforcement."""
    stmt = (
        select(PatientProfile)
        .options(selectinload(PatientProfile.user))
        .where(PatientProfile.id == patient_id)
    )
    patient = (await db.execute(stmt)).scalar_one_or_none()
    if not patient:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient not found")

    # Access authorization check
    if current_user.role == "patient" and patient.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Cannot access other patients' records",
        )
    elif current_user.role == "doctor":
        # Check if doctor is assigned or has consultations/appointments with this patient
        doctor = current_user.doctor_profile
        if not doctor:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Doctor profile not found")
        if patient.assigned_doctor_id != doctor.id:
            # Check appointment
            appt_stmt = select(func.count(Appointment.id)).where(
                Appointment.doctor_id == doctor.id,
                Appointment.patient_id == patient.id,
            )
            has_appt = (await db.execute(appt_stmt)).scalar_one() > 0
            if not has_appt:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Not authorized to access unassigned patient record",
                )

    return patient
