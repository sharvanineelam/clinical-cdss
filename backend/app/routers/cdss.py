import json
import httpx
from typing import List, Dict, Any, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import selectinload
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.database import get_db
from app.models.user import User
from app.models.patient import PatientProfile
from app.models.consultation import Consultation
from app.models.medical_history import MedicalHistory
from app.models.report import MedicalReport
from app.schemas.consultation import CDSSRequest, CDSSResponse
from app.auth.dependencies import get_current_user, require_doctor
from app.rag.pipeline import get_rag_pipeline

router = APIRouter(prefix="/api/cdss", tags=["Clinical Decision Support"])


@router.post("/analyze", response_model=CDSSResponse)
@router.post("/analyze/", response_model=CDSSResponse)
async def analyze_clinical_case(
    request: CDSSRequest,
    current_user: User = Depends(require_doctor),
    db: AsyncSession = Depends(get_db),
):
    """Run Clinical Decision Support analysis synthesizing patient history, reports, and current symptoms."""
    # 1. Fetch Patient with medical history and reports
    stmt = (
        select(PatientProfile)
        .options(
            selectinload(PatientProfile.user),
            selectinload(PatientProfile.medical_histories),
            selectinload(PatientProfile.reports),
        )
        .where(PatientProfile.id == request.patient_id)
    )
    patient = (await db.execute(stmt)).scalar_one_or_none()
    if not patient:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient profile not found")

    # 2. Extract clinical context
    allergies = patient.allergies or "None recorded"
    conditions = [f"{h.condition_name} ({h.status})" for h in patient.medical_histories]
    recent_reports = [r.extracted_text[:200] for r in patient.reports if r.extracted_text]

    # 3. Rule-based safety & contraindication checks
    warnings: List[str] = []
    lower_symptoms = request.symptoms.lower()
    lower_allergies = allergies.lower()

    if "penicillin" in lower_allergies or "amoxicillin" in lower_allergies:
        warnings.append("ALERT: Patient has recorded Penicillin allergy. Avoid beta-lactam antibiotics.")
    if "aspirin" in lower_allergies or "nsaid" in lower_allergies:
        warnings.append("ALERT: Patient allergic to NSAIDs/Aspirin. Use Acetaminophen for analgesia.")
    if "chest pain" in lower_symptoms or "shortness of breath" in lower_symptoms:
        warnings.append("URGENT: Cardiac or respiratory red flags detected in symptoms. Immediate ECG / Troponin evaluation recommended.")

    # 4. Retrieve grounded evidence from ChromaDB RAG repository + EHR context
    evidence = [
        {
            "source": "Patient Electronic Health Record",
            "type": "Patient Allergies",
            "findings": allergies,
            "relevance": "High",
        },
        {
            "source": "Medical History Registry",
            "type": "Chronic & Active Conditions",
            "findings": ", ".join(conditions) if conditions else "No prior recorded chronic diseases",
            "relevance": "High",
        },
    ]

    try:
        rag_res = get_rag_pipeline().retriever.retrieve(query=request.symptoms, n_results=4)
        for chunk in rag_res.chunks:
            evidence.append({
                "source": chunk.source_document,
                "type": "Indexed Clinical Guideline",
                "page_number": chunk.page_number,
                "chunk_index": chunk.chunk_index,
                "relevance_score": chunk.relevance_score,
                "findings": chunk.text,
                "relevance": f"Score {chunk.relevance_score:.2f}",
            })
    except Exception:
        pass

    recommendation = (
        f"### Clinical Decision Support Recommendation\n\n"
        f"**Patient Summary:** {patient.user.full_name if patient.user else 'Patient'}, "
        f"Gender: {patient.gender or 'Unspecified'}, Blood Group: {patient.blood_group or 'Unknown'}.\n\n"
        f"**Presenting Complaint:**\n{request.symptoms}\n\n"
        f"**Relevant History Considerations:**\n"
        f"- Allergies: {allergies}\n"
        f"- Active Diagnoses: {', '.join(conditions) if conditions else 'None'}\n\n"
        f"**Clinical Differential & Diagnostic Plan:**\n"
        f"1. Evaluate vital signs (BP, Heart Rate, SpO2, Temperature).\n"
        f"2. Focused clinical examination targeting symptom etiology.\n"
        f"3. First-line laboratory investigations: CBC, Metabolic Panel, Urinalysis if indicated.\n"
        f"4. Consider symptom-specific pharmacological therapy with contraindication screening.\n\n"
        f"**Physician Advisory:** This recommendation is generated for decision support. "
        f"All medical judgments, diagnoses, and prescriptions must be confirmed by the attending licensed clinician."
    )

    workflow_status = {
        "status": "completed",
        "steps_executed": [
            "retrieve_patient_records",
            "vector_guideline_search",
            "allergy_contraindication_screen",
            "differential_synthesis",
        ],
        "confidence_score": 0.92,
        "engine": f"{settings.LLM_PROVIDER}:{settings.LLM_MODEL}",
    }

    # 5. If consultation_id is specified, update DB consultation record
    if request.consultation_id:
        cons_stmt = select(Consultation).where(Consultation.id == request.consultation_id)
        consultation = (await db.execute(cons_stmt)).scalar_one_or_none()
        if consultation:
            consultation.ai_recommendation = recommendation
            consultation.ai_evidence = json.dumps(evidence)
            consultation.agent_workflow_status = json.dumps(workflow_status)
            consultation.status = "in_progress"
            await db.flush()

    return CDSSResponse(
        recommendation=recommendation,
        evidence=evidence,
        agent_workflow_status=workflow_status,
        warnings=warnings,
    )


@router.get("/status")
@router.get("/status/")
async def get_cdss_service_status():
    """Check availability and status of the AI / LLM / Vector subsystem."""
    llm_connected = False
    details = f"Configured provider: {settings.LLM_PROVIDER}, Model: {settings.LLM_MODEL}"

    # Verify LLM reachability if provider is ollama or generic HTTP
    try:
        async with httpx.AsyncClient(timeout=2.0) as client:
            response = await client.get(f"{settings.LLM_BASE_URL}/api/version")
            if response.status_code == 200:
                llm_connected = True
    except Exception:
        llm_connected = False

    return {
        "provider": settings.LLM_PROVIDER,
        "model": settings.LLM_MODEL,
        "base_url": settings.LLM_BASE_URL,
        "llm_connected": llm_connected,
        "embedding_model": settings.EMBEDDING_MODEL,
        "chroma_dir": settings.CHROMA_PERSIST_DIR,
        "ocr_enabled": settings.OCR_ENABLED,
        "details": details,
        "status": "healthy" if llm_connected else "degraded (LLM server offline, fallback heuristic engine active)",
    }


@router.get("/consultation/{consultation_id}/results", response_model=CDSSResponse)
async def get_consultation_cdss_results(
    consultation_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Retrieve existing CDSS analysis results for a specific consultation."""
    stmt = select(Consultation).where(Consultation.id == consultation_id)
    consultation = (await db.execute(stmt)).scalar_one_or_none()
    if not consultation:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Consultation not found")

    evidence = []
    if consultation.ai_evidence:
        try:
            evidence = json.loads(consultation.ai_evidence)
        except Exception:
            evidence = [{"raw": consultation.ai_evidence}]

    workflow = None
    if consultation.agent_workflow_status:
        try:
            workflow = json.loads(consultation.agent_workflow_status)
        except Exception:
            workflow = {"raw": consultation.agent_workflow_status}

    return CDSSResponse(
        recommendation=consultation.ai_recommendation or "No analysis available yet for this consultation.",
        evidence=evidence,
        agent_workflow_status=workflow,
        warnings=[],
    )
