# Clinical CDSS - System Architecture & Engineering Specifications

## 1. System Overview

The **Adaptive Multi-Agent LLM Framework for Evidence-Based Clinical Decision Support System (CDSS)** is engineered as a secure, distributed healthcare assistance platform designed to augment clinical workflows with source-attributed recommendations.

```mermaid
flowchart TD
    subgraph Client["Presentation Layer (React + Vite + Tailwind)"]
        UI_Admin["Admin Governance Portal"]
        UI_Doc["Doctor Clinical CDSS Portal"]
        UI_Pat["Patient Health Portal"]
        AxiosClient["Centralized Axios API Client (JWT Interceptor)"]
    end

    subgraph Backend["Application Services (FastAPI ASGI)"]
        Gateway["FastAPI API Gateway & Router Dispatch"]
        AuthModule["RBAC & Bcrypt Authentication"]
        AuditEngine["Tamper-Evident Audit Logger"]
    end

    subgraph MultiAgent["LangGraph Multi-Agent Orchestrator"]
        N1["1. Patient Context Agent"] --> N2["2. Safety Triage Agent"]
        N2 --> N3["3. Evidence Retrieval Agent (RAG)"]
        N3 --> N4["4. Clinical Analysis Agent"]
        N4 --> N5["5. Safety & Verification Agent"]
        N5 --> N6["6. Recommendation & Explanation Agent"]
    end

    subgraph Persistence["Storage & Vector Infrastructure"]
        PG[("PostgreSQL 16 Relational DB (SQLAlchemy 2.0 Async)")]
        Chroma[("ChromaDB Vector Store (Cosine Distance)")]
        FileStore["Local Encrypted Uploads Directory"]
    end

    UI_Admin --> AxiosClient
    UI_Doc --> AxiosClient
    UI_Pat --> AxiosClient
    AxiosClient --> Gateway

    Gateway --> AuthModule
    Gateway --> AuditEngine
    Gateway --> MultiAgent
    MultiAgent --> Chroma
    Gateway --> PG
    Gateway --> FileStore
```

---

## 2. Multi-Agent Orchestration Topology

The clinical reasoning loop is modeled as an explicit state graph utilizing **LangGraph**:

1. **Patient Context Agent:** Validates authorized medical history, active prescriptions, allergies, and submitted symptoms.
2. **Safety Triage Agent:** Scans for acute emergency red flags (e.g. crushing substernal chest pain, SpO2 < 90%, anaphylaxis) and tags emergency triage status immediately.
3. **Evidence Retrieval Agent (RAG):** Constructs vectorized semantic queries and fetches nearest neighbor clinical chunks from ChromaDB with similarity thresholding.
4. **Clinical Analysis Agent:** Synthesizes patient context against retrieved clinical guidelines, evaluating diagnostic hypotheses.
5. **Safety & Verification Agent:** Inspects synthesized observations for unsupported claims, drug-allergy contraindications, or hallucinations.
6. **Recommendation & Explanation Agent:** Formats the doctor-reviewable summary with source citations, limitations, and mandatory clinician review disclaimers.

---

## 3. Security, RBAC & Isolation
- **Authentication:** Standard Salted Bcrypt Password Hashing + Cryptographically Signed HMAC-SHA256 JWT Access Tokens.
- **Role Enforcement:** Multi-tier server-side dependency checking via FastAPI dependencies (`require_admin`, `require_role`).
- **Data Isolation:** Patients are strictly prevented from querying records or consultations belonging to other patient IDs via server-side session checks.
