# Clinical CDSS - LangGraph Multi-Agent Orchestration Architecture

## 1. Graph State Machine Topology

The clinical reasoning loop is coordinated through an explicit, validated **LangGraph StateGraph**:

```mermaid
stateDiagram-v2
    [*] --> PatientContextNode: Authorized Case Ingestion
    PatientContextNode --> SafetyTriageNode: Validated EHR State
    
    state SafetyTriageNode {
        [*] --> CheckRedFlags
        CheckRedFlags --> CriticalEmergency: Acute Red Flag Detected
        CheckRedFlags --> RoutineAssessment: Stable Vitals
    }
    
    SafetyTriageNode --> EvidenceRetrievalNode: Query Vector Store
    EvidenceRetrievalNode --> ClinicalAnalysisNode: Attached Evidence Chunks
    ClinicalAnalysisNode --> SafetyValidationNode: Proposed Observations
    
    state SafetyValidationNode {
        [*] --> CrossReferenceAllergies
        CrossReferenceAllergies --> HallucinationCheck: Filter Unsupported Claims
    }
    
    SafetyValidationNode --> DoctorSummaryNode: Validated Payload
    DoctorSummaryNode --> [*]: Formatted Reviewable CDSS Output
```

---

## 2. Agent Node Breakdown

### 1. Patient Context Agent (`patient_info_node`)
- **Input:** `patient_id`, raw symptoms, consultation notes.
- **Function:** Queries database for verified patient medical history, allergies, chronic conditions, and previous medications.
- **Output:** Normalized patient clinical baseline record.

### 2. Safety Triage Agent (`safety_triage_node`)
- **Input:** Patient symptoms and vital signs.
- **Function:** Deterministically inspects for acute emergencies (e.g., crushing chest pain, dyspnea with cyanosis, anaphylactic shock).
- **Output:** Triage rating (`EMERGENCY`, `URGENT`, `ROUTINE`) with emergency escalation instructions.

### 3. Evidence Retrieval Agent (`evidence_retrieval_node`)
- **Input:** Normalized symptoms and clinical queries.
- **Function:** Interacts with `RAGPipeline` to execute similarity search against ChromaDB.
- **Output:** Ranked evidence chunks with source document references.

### 4. Clinical Analysis Agent (`clinical_analysis_node`)
- **Input:** Patient baseline, triage level, and retrieved evidence.
- **Function:** Cross-references case against clinical guidelines to evaluate differential diagnoses and standard of care.

### 5. Safety and Validation Agent (`safety_validation_node`)
- **Input:** Proposed recommendations and patient allergies.
- **Function:** Enforces drug-allergy contraindication checks, flags unverified statements, and verifies guideline adherence.

### 6. Recommendation & Explanation Agent (`doctor_summary_node`)
- **Input:** Validated clinical observations and safety flags.
- **Function:** Synthesizes structured markdown for the physician with mandatory doctor-review disclaimer.

---

## 3. Deterministic Test Adapters

When external LLM inference endpoints (such as Ollama or OpenAI) are unconfigured, deterministic test adapters execute rule-based clinical analysis, guaranteeing the application runs reliably across offline testing environments.
