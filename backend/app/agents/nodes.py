"""Node functions for Clinical CDSS LangGraph workflow.

Implements all clinical agent nodes:
1. patient_info_agent: validates and structures demographics and symptoms
2. safety_triage_agent: screens for RED FLAG symptoms and assigns emergency/urgent/standard triage
3. clinical_analysis_agent: generates structured clinical considerations with mandatory disclaimers
4. evidence_retrieval_agent: executes grounded RAG retrieval from institutional repository
5. evidence_verification_agent: cross-checks analysis against retrieved evidence to flag unsupported claims
6. clinical_summary_agent: compiles comprehensive structured summary with audit trail and disclaimers
"""

from datetime import datetime, timezone
import json
import logging
import re
from typing import Any, Dict, List, Optional

from app.agents.state import ClinicalState
from app.rag.llm_provider import get_llm_provider
from app.rag.pipeline import get_rag_pipeline

logger = logging.getLogger(__name__)

MANDATORY_CLINICAL_DISCLAIMER = (
    "This is a preliminary analysis for clinician review. It is NOT a diagnosis."
)

RED_FLAG_PATTERNS: Dict[str, List[str]] = {
    "chest pain": [
        r"\bchest\s+pain\b",
        r"\bangina\b",
        r"\bchest\s+tightness\b",
        r"\bchest\s+pressure\b",
        r"\bmyocardial\s+infarction\b",
        r"\bheart\s+attack\b"
    ],
    "difficulty breathing": [
        r"\bdifficulty\s+breathing\b",
        r"\bshortness\s+of\s+breath\b",
        r"\bdyspnea\b",
        r"\bsevere\s+wheezing\b",
        r"\bstridor\b",
        r"\bcan'?t\s+breathe\b",
        r"\basphyxi\w*"
    ],
    "severe bleeding": [
        r"\bsevere\s+bleeding\b",
        r"\bmassive\s+hemorrhage\b",
        r"\buncontrolled\s+bleeding\b",
        r"\bhemorrhag\w*",
        r"\bcoughing\s+up\s+blood\b",
        r"\bvomiting\s+blood\b"
    ],
    "loss of consciousness": [
        r"\bloss\s+of\s+consciousness\b",
        r"\bunconscious\b",
        r"\bunresponsive\b",
        r"\bsyncope\b",
        r"\bpassed\s+out\b",
        r"\bblacked\s+out\b",
        r"\bcollapse\b"
    ],
    "stroke symptoms (FAST)": [
        r"\bstroke\b",
        r"\bfacial\s+droop\w*",
        r"\barm\s+weakness\b",
        r"\bslurred\s+speech\b",
        r"\bhemiparesis\b",
        r"\btia\b",
        r"\bsudden\s+numbness\b"
    ],
    "severe allergic reaction": [
        r"\banaphylax\w*",
        r"\bsevere\s+allergic\s+reaction\b",
        r"\bangioedema\b",
        r"\bthroat\s+closing\b",
        r"\blip\s+swelling\b",
        r"\btongue\s+swelling\b"
    ],
    "suicidal ideation": [
        r"\bsuicid\w*",
        r"\bkill\s+(?:myself|himself|herself|themselves)\b",
        r"\bend\s+(?:my|his|her)\s+life\b",
        r"\bself-harm\b"
    ]
}

URGENT_PATTERNS: Dict[str, List[str]] = {
    "high fever": [r"\bhigh\s+fever\b", r"\bfever\s+above\s+10[2-5]\b", r"\bhyperpyrexia\b"],
    "severe pain": [r"\bsevere\s+(?:abdominal|head|back)\s+pain\b", r"\b10/10\s+pain\b", r"\bworst\s+headache\b"],
    "persistent vomiting": [r"\bpersistent\s+vomiting\b", r"\bunable\s+to\s+keep\s+liquids\s+down\b", r"\bsevere\s+dehydration\b"],
    "acute confusion": [r"\bacute\s+confusion\b", r"\baltered\s+mental\s+status\b", r"\bdisorientation\b"]
}


# ============================================================================
# 1. Patient Info Agent
# ============================================================================
def patient_info_agent(state: ClinicalState) -> Dict[str, Any]:
    """Validate and structure symptoms and patient demographics.

    Uses LLM if available; otherwise uses deterministic clinical rule parsing.
    """
    symptoms_raw = state.get("symptoms", "")
    patient_info = state.get("patient_info") or {}
    llm = get_llm_provider()

    workflow_entry = {
        "agent": "patient_info",
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "status": "completed",
        "message": "Patient information and symptoms structured."
    }

    # Clean symptoms text removing redundant duration/severity annotations if present
    clean_symp_text = re.sub(r"\b(?:duration|severity)\s*:[^\n,;.]*", "", symptoms_raw, flags=re.IGNORECASE).strip()
    clean_symp_text = clean_symp_text.strip(".,; ") or symptoms_raw

    # Extract distinct non-empty symptoms without duplication
    split_symptoms = []
    for s in re.split(r"[,;.\n]+", clean_symp_text):
        token = s.strip()
        if token and len(token) > 1 and token.lower() not in [sym.lower() for sym in split_symptoms]:
            split_symptoms.append(token)
    if not split_symptoms and symptoms_raw.strip():
        split_symptoms = [symptoms_raw.strip()]

    # Explicit patient-reported severity vs system-assessed severity
    reported_severity = patient_info.get("reported_severity") or patient_info.get("severity")
    lower_symp = symptoms_raw.lower()

    # System heuristic assessment
    heuristic_severity = "moderate"
    if any(w in lower_symp for w in ["severe", "intense", "extreme", "critical", "acute"]):
        heuristic_severity = "severe"
    elif any(w in lower_symp for w in ["mild", "slight", "minor", "subtle"]):
        heuristic_severity = "mild"

    # Preserve patient-reported severity unless strong acute indicators exist
    patient_reported_severity = reported_severity if reported_severity in ("mild", "moderate", "severe") else heuristic_severity
    system_assessed_severity = heuristic_severity if reported_severity is None else reported_severity

    # Extract duration heuristics if not explicitly passed
    duration_match = re.search(r"\b(\d+\s*(?:day|days|hour|hours|week|weeks|month|months))\b", lower_symp)
    duration = patient_info.get("duration") or (duration_match.group(1) if duration_match else None)

    validated_info = {
        "raw_symptoms": clean_symp_text,
        "extracted_symptoms": split_symptoms,
        "patient_reported_severity": patient_reported_severity,
        "estimated_severity": system_assessed_severity,
        "duration": duration,
        "patient_demographics": {
            "name": patient_info.get("name"),
            "age": patient_info.get("age"),
            "gender": patient_info.get("gender"),
            "medical_history": patient_info.get("medical_history", []),
            "allergies": patient_info.get("allergies", [])
        },
        "method": "rule_based"
    }

    # Attempt LLM enhancement if available
    if llm.is_available():
        try:
            prompt = (
                f"Extract structured clinical symptoms from the following description into JSON format:\n"
                f"Description: '{symptoms_raw}'\n"
                f"Patient info: {json.dumps(patient_info)}\n"
                f"Return JSON strictly with keys: 'symptoms_list' (list of strings), 'primary_concern' (string), "
                f"'severity' ('mild', 'moderate', or 'severe'), 'duration' (string or null)."
            )
            res = llm.generate(prompt=prompt, system_prompt="You are a clinical data extraction assistant. Output valid JSON only.")
            if isinstance(res, str) and res.strip().startswith("{"):
                extracted_data = json.loads(res.strip())
                validated_info["extracted_symptoms"] = extracted_data.get("symptoms_list", split_symptoms)
                validated_info["primary_concern"] = extracted_data.get("primary_concern", "")
                validated_info["estimated_severity"] = extracted_data.get("severity", severity)
                validated_info["duration"] = extracted_data.get("duration", duration)
                validated_info["method"] = "llm_extracted"
        except Exception as exc:
            logger.warning(f"LLM symptom parsing failed, using rule-based fallback: {exc}")

    return {
        "validated_info": validated_info,
        "workflow_status": [workflow_entry],
        "current_agent": "patient_info"
    }


# ============================================================================
# 2. Safety Triage Agent
# ============================================================================
def safety_triage_agent(state: ClinicalState) -> Dict[str, Any]:
    """Screen for emergency red flag symptoms and assign triage category."""
    symptoms_text = state.get("symptoms", "").lower()
    validated_info = state.get("validated_info") or {}
    extra_symps = [s.lower() for s in validated_info.get("extracted_symptoms", [])]
    combined_text = f"{symptoms_text} {' '.join(extra_symps)}"

    detected_red_flags: List[str] = []
    for flag_name, patterns in RED_FLAG_PATTERNS.items():
        for pat in patterns:
            if re.search(pat, combined_text, re.IGNORECASE):
                if flag_name not in detected_red_flags:
                    detected_red_flags.append(flag_name)
                break

    detected_urgents: List[str] = []
    for urgent_name, patterns in URGENT_PATTERNS.items():
        for pat in patterns:
            if re.search(pat, combined_text, re.IGNORECASE):
                if urgent_name not in detected_urgents:
                    detected_urgents.append(urgent_name)
                break

    warnings: List[str] = []
    if detected_red_flags:
        triage_level = "emergency"
        escalation_guidance = (
            f"EMERGENCY PROTOCOL ACTIVATED: Detected life-threatening warning signs: "
            f"{', '.join(detected_red_flags)}. Immediate physician evaluation, emergency department triage, "
            f"or 911 activation required immediately."
        )
        warnings.append(
            f"CRITICAL SAFETY ALERT: Red flag symptoms identified ({', '.join(detected_red_flags)}). "
            f"Immediate emergency medical evaluation indicated."
        )
    elif detected_urgents:
        triage_level = "urgent"
        escalation_guidance = (
            f"URGENT ATTENTION REQUIRED: Detected potentially acute symptoms: "
            f"{', '.join(detected_urgents)}. Patient requires clinical evaluation within 2-4 hours."
        )
        warnings.append(f"URGENT NOTICE: Potentially acute symptoms ({', '.join(detected_urgents)}) require prompt evaluation.")
    else:
        triage_level = "standard"
        escalation_guidance = (
            "Standard clinical priority. Routine consultation and diagnostic evaluation recommended."
        )

    safety_assessment = {
        "triage_level": triage_level,
        "red_flags": detected_red_flags,
        "urgent_indicators": detected_urgents,
        "escalation_guidance": escalation_guidance,
        "screening_timestamp": datetime.now(timezone.utc).isoformat()
    }

    workflow_entry = {
        "agent": "safety_triage",
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "status": "completed",
        "triage_level": triage_level,
        "message": f"Safety screening completed: Triage level '{triage_level.upper()}' assigned."
    }

    return {
        "safety_assessment": safety_assessment,
        "warnings": warnings,
        "workflow_status": [workflow_entry],
        "current_agent": "safety_triage"
    }


# ============================================================================
# 3. Clinical Analysis Agent
# ============================================================================
def clinical_analysis_agent(state: ClinicalState) -> Dict[str, Any]:
    """Analyze symptoms and patient info to propose clinical considerations."""
    symptoms = state.get("symptoms", "")
    validated_info = state.get("validated_info") or {}
    patient_info = state.get("patient_info") or {}
    safety = state.get("safety_assessment") or {}
    llm = get_llm_provider()

    workflow_entry = {
        "agent": "clinical_analysis",
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "status": "completed",
        "message": "Preliminary clinical considerations formulated."
    }

    if llm.is_available():
        system_prompt = (
            "You are a clinical decision support specialist. Analyze the patient presentation and "
            "provide preliminary differential considerations for clinician review.\n"
            "CRITICAL RULES:\n"
            "1. You do NOT provide a definitive diagnosis.\n"
            "2. Suggest differential considerations and diagnostic evaluations for the treating physician.\n"
            f"3. You MUST include the mandatory disclaimer: '{MANDATORY_CLINICAL_DISCLAIMER}'."
        )
        user_prompt = (
            f"Patient Presentation:\n"
            f"- Symptoms: {symptoms}\n"
            f"- Extracted Factors: {validated_info.get('extracted_symptoms', [])}\n"
            f"- Demographics: Age={patient_info.get('age')}, Gender={patient_info.get('gender')}\n"
            f"- Medical History: {patient_info.get('medical_history', [])}\n"
            f"- Allergies: {patient_info.get('allergies', [])}\n"
            f"- Triage Priority: {safety.get('triage_level', 'standard')}\n\n"
            f"Provide:\n"
            f"1. Potential differential considerations (conditions to consider)\n"
            f"2. Relevant risk factors based on history\n"
            f"3. Recommended diagnostic evaluations / workups for clinician review\n"
        )
        res = llm.generate(prompt=user_prompt, system_prompt=system_prompt)
        analysis_text = str(res) if isinstance(res, str) else res.get("message", "")
        llm_used = True
    else:
        # Rule-based fallback
        llm_used = False
        symp_list = validated_info.get("extracted_symptoms", [symptoms])
        analysis_text = (
            f"Structured Symptom Analysis (LLM Offline Fallback):\n"
            f"- Reported Symptoms: {', '.join(symp_list)}\n"
            f"- Reported Severity: {validated_info.get('estimated_severity', 'moderate')}\n"
            f"- Patient Demographics: Age={patient_info.get('age', 'N/A')}, Gender={patient_info.get('gender', 'N/A')}\n"
            f"- Relevant Medical History: {', '.join(patient_info.get('medical_history', ['None recorded']))}\n"
            f"- Known Allergies: {', '.join(patient_info.get('allergies', ['None recorded']))}\n"
            f"- Clinical Note: Automated LLM differential generation is unavailable. "
            f"Please review institutional clinical guidelines and conduct physician examination.\n\n"
            f"{MANDATORY_CLINICAL_DISCLAIMER}"
        )

    # Ensure disclaimer is strictly included
    if MANDATORY_CLINICAL_DISCLAIMER not in analysis_text:
        analysis_text += f"\n\n{MANDATORY_CLINICAL_DISCLAIMER}"

    clinical_analysis = {
        "analysis_text": analysis_text,
        "disclaimer": MANDATORY_CLINICAL_DISCLAIMER,
        "llm_used": llm_used,
        "timestamp": datetime.now(timezone.utc).isoformat()
    }

    return {
        "clinical_analysis": clinical_analysis,
        "workflow_status": [workflow_entry],
        "current_agent": "clinical_analysis"
    }


# ============================================================================
# 4. Evidence Retrieval Agent
# ============================================================================
def evidence_retrieval_agent(state: ClinicalState) -> Dict[str, Any]:
    """Retrieve relevant clinical evidence from the RAG knowledge repository."""
    symptoms = state.get("symptoms", "")
    validated_info = state.get("validated_info") or {}
    pipeline = get_rag_pipeline()

    # Construct search query from symptoms and primary concerns
    query_parts = [symptoms]
    extracted = validated_info.get("extracted_symptoms", [])
    if extracted:
        query_parts.append(" ".join(extracted))

    search_query = " ".join(query_parts).strip()

    try:
        retrieval_res = pipeline.retriever.retrieve(query=search_query, n_results=5)
        has_evidence = retrieval_res.has_results
        chunks = [c.to_dict() for c in retrieval_res.chunks]
        sources = list(dict.fromkeys([c.source_document for c in retrieval_res.chunks if c.source_document]))
    except Exception as exc:
        logger.error(f"Evidence retrieval failed: {exc}")
        has_evidence = False
        chunks = []
        sources = []

    retrieved_evidence = {
        "has_evidence": has_evidence,
        "query": search_query,
        "chunks": chunks,
        "sources": sources,
        "retrieval_count": len(chunks),
        "message": (
            f"Retrieved {len(chunks)} verified evidence chunk(s) from {len(sources)} document(s)."
            if has_evidence else
            "No matching clinical evidence found in the institutional knowledge base."
        ),
        "timestamp": datetime.now(timezone.utc).isoformat()
    }

    workflow_entry = {
        "agent": "evidence_retrieval",
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "status": "completed",
        "message": f"Retrieved {len(chunks)} evidence chunk(s) from repository."
    }

    return {
        "retrieved_evidence": retrieved_evidence,
        "workflow_status": [workflow_entry],
        "current_agent": "evidence_retrieval"
    }


# ============================================================================
# 5. Evidence Verification Agent
# ============================================================================
def evidence_verification_agent(state: ClinicalState) -> Dict[str, Any]:
    """Verify clinical analysis against retrieved evidence to flag unsupported claims."""
    analysis = state.get("clinical_analysis") or {}
    analysis_text = analysis.get("analysis_text", "")
    evidence_data = state.get("retrieved_evidence") or {}
    chunks = evidence_data.get("chunks", [])
    has_evidence = evidence_data.get("has_evidence", False)
    llm = get_llm_provider()

    workflow_entry = {
        "agent": "evidence_verification",
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "status": "completed",
        "message": "Evidence verification completed."
    }

    if not has_evidence or not chunks:
        # No evidence available
        verification_result = {
            "status": "unverified_no_evidence",
            "supported_findings": [],
            "unsupported_findings": ["All clinical considerations are pending institutional evidence citation."],
            "verification_notes": "No institutional clinical documentation was found in the vector store.",
            "method": "no_evidence_fallback"
        }
        return {
            "verification_result": verification_result,
            "workflow_status": [workflow_entry],
            "current_agent": "evidence_verification"
        }

    # Combined evidence text
    evidence_text = "\n\n".join([f"[{c.get('source_document', 'Doc')}]: {c.get('text', '')}" for c in chunks])

    if llm.is_available():
        try:
            prompt = (
                f"Verify whether the following clinical analysis is supported by the retrieved institutional evidence.\n\n"
                f"Retrieved Evidence:\n{evidence_text}\n\n"
                f"Clinical Analysis:\n{analysis_text}\n\n"
                f"Identify:\n"
                f"1. Findings/claims directly supported by the evidence.\n"
                f"2. Claims or suggestions not explicitly supported by the evidence.\n"
                f"Return JSON with keys: 'status' ('verified', 'partially_verified', or 'unsupported'), "
                f"'supported_findings' (list of strings), 'unsupported_findings' (list of strings), 'verification_notes' (string)."
            )
            res = llm.generate(prompt=prompt, system_prompt="You are a strict clinical auditor. Return JSON only.")
            if isinstance(res, str) and res.strip().startswith("{"):
                v_data = json.loads(res.strip())
                v_data["method"] = "llm_verification"
                return {
                    "verification_result": v_data,
                    "workflow_status": [workflow_entry],
                    "current_agent": "evidence_verification"
                }
        except Exception as exc:
            logger.warning(f"LLM verification failed; falling back to keyword overlap: {exc}")

    # Fallback keyword overlap verification
    def get_keywords(text: str) -> set:
        words = re.findall(r"\b[a-zA-Z]{4,}\b", text.lower())
        stopwords = {"this", "that", "with", "from", "patient", "clinical", "which", "about", "could", "would", "should"}
        return set(words) - stopwords

    ev_keywords = get_keywords(evidence_text)
    an_keywords = get_keywords(analysis_text)
    overlap = ev_keywords.intersection(an_keywords)

    if len(overlap) >= 5:
        status = "partially_verified"
        notes = f"Evidence keyword overlap confirmed ({len(overlap)} matching clinical terms)."
        supported = [f"Terms supported by evidence: {', '.join(list(overlap)[:8])}"]
        unsupported = ["Specific treatment decisions require clinician cross-reference with full guideline text."]
    else:
        status = "unsupported"
        notes = "Low semantic/keyword overlap between retrieved documents and clinical considerations."
        supported = []
        unsupported = ["Analysis claims lack direct evidence match in current knowledge base."]

    verification_result = {
        "status": status,
        "supported_findings": supported,
        "unsupported_findings": unsupported,
        "verification_notes": notes,
        "keyword_overlap_count": len(overlap),
        "method": "keyword_matching_fallback"
    }

    return {
        "verification_result": verification_result,
        "workflow_status": [workflow_entry],
        "current_agent": "evidence_verification"
    }


# ============================================================================
# 6. Clinical Summary Agent
# ============================================================================
def clinical_summary_agent(state: ClinicalState) -> Dict[str, Any]:
    """Compile all agent outputs into a comprehensive clinical summary."""
    patient_id = state.get("patient_id")
    symptoms = state.get("symptoms", "")
    validated_info = state.get("validated_info") or {}
    safety = state.get("safety_assessment") or {}
    analysis = state.get("clinical_analysis") or {}
    evidence = state.get("retrieved_evidence") or {}
    verification = state.get("verification_result") or {}
    llm = get_llm_provider()

    workflow_entry = {
        "agent": "clinical_summary",
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "status": "completed",
        "message": "Comprehensive clinical decision support summary compiled."
    }

    # Structured summary components
    triage_level = safety.get("triage_level", "standard").upper()
    red_flags = safety.get("red_flags", [])
    evidence_count = evidence.get("retrieval_count", 0)
    sources = evidence.get("sources", [])

    narrative_summary = ""
    if llm.is_available():
        try:
            prompt = (
                f"Compile a cohesive clinical summary for physician review using the following details:\n"
                f"- Patient ID: {patient_id}\n"
                f"- Symptoms: {symptoms}\n"
                f"- Triage Priority: {triage_level} (Red Flags: {red_flags})\n"
                f"- Preliminary Considerations: {analysis.get('analysis_text', '')}\n"
                f"- Evidence Grounding: {evidence_count} chunks from sources: {sources}\n"
                f"- Verification Result: {verification.get('status', 'unverified')}\n\n"
                f"Format with sections: Patient Presentation, Safety Screening, Preliminary Considerations, "
                f"Evidence Grounding, and Physician Action Items."
            )
            res = llm.generate(
                prompt=prompt,
                system_prompt=(
                    f"You are a clinical decision support synthesizer. Synthesize factual, objective notes for the clinician. "
                    f"Mandatory disclaimer: '{MANDATORY_CLINICAL_DISCLAIMER}'."
                )
            )
            if isinstance(res, str) and len(res.strip()) > 50:
                narrative_summary = res.strip()
        except Exception as exc:
            logger.warning(f"LLM summary generation failed: {exc}")

    if not narrative_summary:
        # Fallback structured summary
        pat_sev = validated_info.get("patient_reported_severity") or validated_info.get("estimated_severity", "moderate")
        sys_sev = validated_info.get("estimated_severity", pat_sev)
        dur = validated_info.get("duration") or "Unspecified"
        evidence_note = (
            f"- Evidence Chunks Retrieved: {evidence_count}\n   - Document Sources: {', '.join(sources)}"
            if evidence_count > 0 else
            "- No supporting documents were retrieved from the medical knowledge repository."
        )
        narrative_summary = (
            f"CLINICAL GUIDANCE ASSESSMENT SUMMARY\n"
            f"====================================\n"
            f"1. PATIENT INFORMATION & SYMPTOMS:\n"
            f"   - Reported Symptoms: {symptoms}\n"
            f"   - Duration: {dur}\n"
            f"   - Patient-Reported Severity: {pat_sev.capitalize()}\n"
            f"   - System-Assessed Severity: {sys_sev.capitalize()}\n\n"
            f"2. SAFETY & TRIAGE ASSESSMENT:\n"
            f"   - Triage Category: {triage_level}\n"
            f"   - Red Flags / Warning Signs: {', '.join(red_flags) if red_flags else 'None detected'}\n"
            f"   - Escalation Guidance: {safety.get('escalation_guidance', 'Standard priority')}\n\n"
            f"3. PRELIMINARY CLINICAL CONSIDERATIONS:\n"
            f"   {analysis.get('analysis_text', 'No clinical analysis available.')}\n\n"
            f"4. RELEVANT EVIDENCE GROUNDING:\n"
            f"   {evidence_note}\n\n"
            f"5. RECOMMENDED NEXT STEPS:\n"
            f"   - Consult a licensed physician for clinical examination and formal diagnosis.\n"
            f"   - Monitor symptoms for acute escalation or red-flag warning signs.\n\n"
            f"MANDATORY CLINICAL DISCLAIMER:\n"
            f"{MANDATORY_CLINICAL_DISCLAIMER}"
        )

    # Ensure disclaimer
    if MANDATORY_CLINICAL_DISCLAIMER not in narrative_summary:
        narrative_summary += f"\n\n{MANDATORY_CLINICAL_DISCLAIMER}"

    clinical_summary = {
        "patient_id": patient_id,
        "narrative": narrative_summary,
        "summary": narrative_summary,
        "recommendation": narrative_summary,
        "triage_level": triage_level.lower(),
        "red_flags": red_flags,
        "sources": sources,
        "verification_status": verification.get("status", "unverified"),
        "disclaimer": MANDATORY_CLINICAL_DISCLAIMER,
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "llm_used": bool(llm.is_available() and narrative_summary)
    }

    return {
        "clinical_summary": clinical_summary,
        "completed": True,
        "workflow_status": [workflow_entry],
        "current_agent": "clinical_summary"
    }
