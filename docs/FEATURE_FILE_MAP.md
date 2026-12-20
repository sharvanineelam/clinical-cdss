# Clinical CDSS - Feature-to-File Implementation Map

This document provides a comprehensive mapping of every architectural capability and feature in the **Adaptive Multi-Agent LLM Framework for Evidence-Based Clinical Decision Support System (CDSS) Using RAG** to its exact files, models, APIs, and tests.

---

## 1. Feature Map Table

| Feature Description | Frontend Component & Path | Backend Router & Path | SQLAlchemy Model / Migration | API Endpoints | Test Verification File |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **User Authentication & JWT Tokens** | `frontend/src/pages/LoginPage.jsx`<br>`frontend/src/pages/RegisterPage.jsx`<br>`frontend/src/contexts/AuthContext.jsx` | `backend/app/routers/auth.py`<br>`backend/app/auth/security.py` | `app/models/user.py`<br>`001_initial_schema.py` | `POST /api/auth/register`<br>`POST /api/auth/login`<br>`GET /api/auth/me` | `backend/tests/test_auth.py` |
| **Role-Based Access Control (RBAC)** | `frontend/src/components/ProtectedRoute.jsx` | `backend/app/auth/dependencies.py` | `User.role` column (`doctor`, `patient`, `admin`) | Validated via HTTP 403 Forbidden interceptors | `backend/tests/test_roles.py` |
| **Doctor Dashboard & Analytics** | `frontend/src/pages/doctor/DoctorDashboard.jsx`<br>`frontend/src/components/DoctorLayout.jsx` | `backend/app/routers/doctors.py` | `app/models/doctor.py`<br>`app/models/patient.py` | `GET /api/doctors/dashboard`<br>`GET /api/doctors/patients` | `backend/tests/test_patients.py` |
| **Patient Profile & Management** | `frontend/src/pages/doctor/MyPatients.jsx`<br>`frontend/src/pages/doctor/PatientDetail.jsx` | `backend/app/routers/patients.py` | `app/models/patient.py`<br>`app/models/medical_history.py` | `GET /api/patients`<br>`GET /api/patients/{id}`<br>`PUT /api/patients/profile` | `backend/tests/test_patients.py`<br>`backend/tests/test_roles.py` |
| **Patient Symptom Submission** | `frontend/src/pages/patient/SymptomChecker.jsx`<br>`frontend/src/pages/patient/PatientDashboard.jsx` | `backend/app/routers/patients.py` | `PatientProfile`<br>`MedicalHistory` | `POST /api/patients/symptoms`<br>`GET /api/patients/dashboard` | `backend/tests/test_patients.py` |
| **Medical Report Upload & PyMuPDF** | `frontend/src/pages/patient/MyReports.jsx` | `backend/app/routers/reports.py`<br>`backend/app/services/report_processor.py` | `app/models/report.py` | `POST /api/reports/upload`<br>`GET /api/reports`<br>`GET /api/reports/{id}/download` | `backend/tests/test_reports.py` |
| **Clinical Appointments** | `frontend/src/pages/doctor/Appointments.jsx`<br>`frontend/src/pages/patient/MyAppointments.jsx` | `backend/app/routers/appointments.py` | `app/models/appointment.py` | `GET /api/appointments`<br>`POST /api/appointments`<br>`PUT /api/appointments/{id}`<br>`DELETE /api/appointments/{id}` | `backend/tests/test_appointments.py` |
| **Digital Prescriptions** | `frontend/src/pages/doctor/Prescriptions.jsx`<br>`frontend/src/pages/patient/MyPrescriptions.jsx` | `backend/app/routers/prescriptions.py` | `app/models/prescription.py` | `GET /api/prescriptions`<br>`POST /api/prescriptions`<br>`GET /api/prescriptions/{id}` | `backend/tests/test_prescriptions.py` |
| **Doctor Consultations & Records** | `frontend/src/pages/doctor/Consultations.jsx`<br>`frontend/src/pages/doctor/ConsultationDetail.jsx`<br>`frontend/src/pages/patient/ConsultationHistory.jsx` | `backend/app/routers/consultations.py` | `app/models/consultation.py` | `GET /api/consultations`<br>`POST /api/consultations`<br>`GET /api/consultations/{id}` | Integration verified |
| **RAG Knowledge Ingestion & Vector Store** | `frontend/src/pages/admin/AdminKnowledge.jsx`<br>`frontend/src/pages/doctor/KnowledgeBase.jsx` | `backend/app/routers/knowledge.py`<br>`backend/app/rag/vector_store.py` | `app/models/knowledge_document.py` | `POST /api/knowledge/upload`<br>`GET /api/knowledge`<br>`POST /api/knowledge/{id}/process`<br>`DELETE /api/knowledge/{id}` | `backend/tests/test_rag.py` |
| **Multi-Agent LangGraph CDSS Engine** | `frontend/src/pages/doctor/ClinicalDecisionSupport.jsx`<br>`frontend/src/pages/admin/AdminAIServices.jsx` | `backend/app/routers/cdss.py`<br>`backend/app/agents/graph.py`<br>`backend/app/agents/runner.py` | `app/agents/state.py` (Structured Agent State) | `POST /api/cdss/analyze`<br>`GET /api/cdss/status/{id}`<br>`GET /api/cdss/results/{id}` | `backend/tests/test_agents.py`<br>`backend/tests/test_rag.py` |
| **Admin System Governance & Users** | `frontend/src/pages/admin/AdminDashboard.jsx`<br>`frontend/src/pages/admin/AdminUsers.jsx` | `backend/app/routers/admin.py` | `app/models/user.py` | `GET /api/admin/stats`<br>`GET /api/admin/users`<br>`PUT /api/admin/users/{id}/activate`<br>`PUT /api/admin/users/{id}/deactivate`<br>`PUT /api/admin/users/{id}/role` | `backend/tests/test_admin.py` |
| **Governance Audit Logs** | `frontend/src/pages/admin/AdminAuditLogs.jsx` | `backend/app/routers/admin.py`<br>`backend/app/services/audit.py` | `app/models/audit_log.py` | `GET /api/admin/audit-logs` | `backend/tests/test_admin.py` |
| **System Diagnostics & Health Probe** | `frontend/src/pages/admin/AdminSystemStatus.jsx` | `backend/app/main.py`<br>`backend/app/routers/admin.py` | Health Check Service | `GET /health`<br>`GET /`<br>`GET /api/admin/ai-status` | `backend/tests/test_health.py` |

---

## 2. Developer Extension Guide: Where to Edit Code

### How to Add a New Page
1. Create your component in `frontend/src/pages/{role}/{YourPageName}.jsx`.
2. Add the corresponding route in `frontend/src/App.jsx` under the appropriate `ProtectedRoute`.
3. Add navigation links and icons in `frontend/src/components/{Role}Layout.jsx`.

### How to Add a UI Component
1. Create `frontend/src/components/{ComponentName}.jsx`.
2. Export the component and write unit tests in `frontend/src/test/components.test.jsx`.

### How to Add a New Backend API Endpoint
1. Define Pydantic request/response schemas in `backend/app/schemas/`.
2. Implement your route handler in `backend/app/routers/{domain}.py` with authorization dependencies (`get_current_user` or `require_role`).
3. If creating a new router, register it in `backend/app/main.py` using `app.include_router(...)`.
4. Add corresponding client method in `frontend/src/services/api.js`.

### How to Add a Database Model & Alembic Migration
1. Define the model class inheriting from `Base` in `backend/app/models/{model_name}.py`.
2. Export the model in `backend/app/models/__init__.py` and import in `backend/alembic/env.py`.
3. Generate the migration revision:
   ```powershell
   cd backend
   .\venv\Scripts\alembic revision --autogenerate -m "add_new_table"
   .\venv\Scripts\alembic upgrade head
   ```

### How to Modify Authentication & Security Policies
- Token configuration & cryptographic hashing: `backend/app/auth/security.py`.
- Role verification and token bearer injection: `backend/app/auth/dependencies.py`.
- Client-side token storage and HTTP 401 interceptors: `frontend/src/services/api.js` and `frontend/src/contexts/AuthContext.jsx`.

### How to Customize RAG Retrieval & Similarity Thresholds
- Chunking parameters (chunk size, overlap): `backend/app/rag/document_processor.py`.
- Embedding model configuration: `backend/app/rag/embeddings.py` (default: BAAI/bge-small-en-v1.5).
- ChromaDB vector persistence and collection queries: `backend/app/rag/vector_store.py`.
- Relevance threshold & evidence formatting: `backend/app/rag/pipeline.py`.

### How to Add a New Multi-Agent Node
1. Define the agent node logic in `backend/app/agents/nodes.py`.
2. Update the shared state dictionary in `backend/app/agents/state.py`.
3. Add the node and transition edges in `backend/app/agents/graph.py` using `workflow.add_node(...)` and `workflow.add_edge(...)`.
4. Add corresponding unit tests in `backend/tests/test_agents.py`.

### How to Change LLM & Embedding Settings
- Modify default parameters in `backend/app/config.py` (`LLM_PROVIDER`, `LLM_BASE_URL`, `LLM_MODEL`, `EMBEDDING_MODEL`).
- Or supply overrides in `backend/.env` without modifying code.
