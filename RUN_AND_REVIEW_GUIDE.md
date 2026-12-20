# Clinical CDSS - Complete Windows Execution & College Review Guide

**Project Title:** AN ADAPTIVE MULTI-AGENT LLM FRAMEWORK FOR EVIDENCE-BASED CLINICAL DECISION SUPPORT SYSTEM (CDSS) USING RAG  
**Target Environment:** Microsoft Windows 10 / 11 (PowerShell)  
**Workspace Directory:** `C:\Users\Administrator\.gemini\antigravity\scratch\clinical-cdss`  

---

## 1. System Requirements & Port Allocation

| Component | Technology | Default Port / URL | Description |
| :--- | :--- | :--- | :--- |
| **Frontend Application** | React 18, Vite 5, Tailwind CSS | `http://localhost:5173` | Clinician, Patient, & Admin portals |
| **Backend REST API** | FastAPI ASGI, SQLAlchemy 2.0 | `http://127.0.0.1:8000` | REST API service |
| **Interactive API Docs** | Swagger UI | `http://127.0.0.1:8000/docs` | OpenAPI interactive documentation |
| **Backend Health Probe** | JSON Health Endpoint | `http://127.0.0.1:8000/health` | Service and database probe |
| **Database** | PostgreSQL 16 (or SQLite fallback) | `localhost:5432` | Relational clinical database |
| **Vector Database** | ChromaDB (embedded) | Local filesystem (`chroma_data/`) | Evidence guidelines embeddings |

---

## 2. Fast-Start Execution (Automated Scripts)

Open PowerShell as Administrator and navigate to the project directory:

```powershell
cd C:\Users\Administrator\.gemini\antigravity\scratch\clinical-cdss
```

### Option A: Complete Diagnostic Check
Verify your Python virtual environment, Node.js, and database services:
```powershell
.\check.ps1
```

### Option B: One-Click Dual Launch
Launch both backend and frontend servers in separate windows automatically:
```powershell
.\start.ps1
```
To shut down both servers cleanly:
```powershell
.\stop.ps1
```

---

## 3. Manual Step-by-Step Setup & Execution

### Step 1: Backend Setup & Virtual Environment

1. Navigate to the backend directory:
   ```powershell
   cd C:\Users\Administrator\.gemini\antigravity\scratch\clinical-cdss\backend
   ```
2. Activate the pre-configured virtual environment:
   ```powershell
   .\venv\Scripts\Activate.ps1
   ```
   *(If script execution is disabled on your machine, run `Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass` first).*

3. Initialize the database and demo data:
   ```powershell
   # Run initial schema setup and load synthetic clinical records
   python seed_data.py
   ```

4. Bootstrap or update the System Administrator account via CLI:
   ```powershell
   python scripts\create_admin.py --email "admin@cdss.local" --password "Admin@123456" --name "System Administrator"
   ```

5. Launch the FastAPI server:
   ```powershell
   uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
   ```

### Step 2: Frontend Setup & Dev Server

1. Open a new PowerShell terminal and navigate to `frontend`:
   ```powershell
   cd C:\Users\Administrator\.gemini\antigravity\scratch\clinical-cdss\frontend
   ```
2. Start the Vite development server:
   ```powershell
   npm run dev
   ```
3. Open your browser and navigate to:
   ```
   http://localhost:5173
   ```

---

## 4. College Project Review & Demonstration Script

### Demo Persona 1: Clinician / Doctor Portal
- **Login Credentials:** `dr.smith@cdss.local` / `Doctor123!@#`
- **Recommended Evaluation Flow:**
  1. **Dashboard (`/doctor/dashboard`):** Review live statistics showing assigned patients, scheduled appointments, and pending consultations.
  2. **My Patients (`/doctor/patients`):** Click on a patient record (e.g., James Patient) to inspect their EHR, diagnostic lab history, and allergies.
  3. **Clinical Decision Support (`/doctor/cdss`):** Select a patient, input clinical symptoms (e.g., *"Persistent cough, low-grade fever, mild chest discomfort for 4 days"*), and click **Run Clinical Decision Support**. Observe:
     - Real-time contraindication screening against recorded patient allergies.
     - Multi-agent LangGraph execution log.
     - Evidence attribution citations retrieved from clinical guidelines.
  4. **Appointments & Consultations (`/doctor/appointments`, `/doctor/consultations`):** Notice immediate page loading without redirects or session drops.
  5. **Physician Profile (`/doctor/profile`):** Edit phone number, specialization, years of experience, and clinical bio. Click **Save Profile Changes**, reload the page, and observe full persistence.

---

### Demo Persona 2: Patient Portal
- **Login Credentials:** `james.patient@cdss.local` / `Patient123!@#`
- **Recommended Evaluation Flow:**
  1. **Patient Dashboard (`/patient/dashboard`):** Review upcoming appointments and active prescription cards.
  2. **AI Symptom Checker (`/patient/symptoms`):** Input symptoms to receive informational guidance and safety triage. Observe:
     - Prominent non-diagnostic medical disclaimer banner.
     - Triage priority level (Standard / Urgent / Emergency).
     - Direct button to book an appointment with their assigned clinician.
  3. **Medical History (`/patient/medical-history`):** View past conditions. Click **Document Condition**, enter a new condition (e.g., *"Mild Bronchial Asthma"*), and verify it appears immediately in the condition cards.
  4. **Appointments (`/patient/appointments`):** Schedule an appointment by picking a doctor, date, and reason.
  5. **Patient Profile (`/patient/profile`):** Update address, emergency contact, or blood group, click save, and reload to verify persistence.

---

### Demo Persona 3: Administrator Portal
- **Login Credentials:** `admin@cdss.local` / `Admin@123456`
- **Recommended Evaluation Flow:**
  1. **Admin System Stats (`/admin/dashboard`):** View aggregate system-wide counts of users, doctors, patients, appointments, and prescriptions.
  2. **User Management (`/admin/users`):** Activate or deactivate user accounts and modify user roles.
  3. **Knowledge Base Repository (`/admin/knowledge`):** View ingested clinical guidelines and trigger vector ingestion.
  4. **Regulatory Audit Logs (`/admin/audit-logs`):** Inspect the real-time immutable audit trail recording every login, registration, and profile modification with timestamps and IP addresses.
  5. **AI Subsystem Diagnostics (`/admin/ai-services`):** Review LLM connection status, embedding model health, and ChromaDB vector persistence.

---

## 5. Automated Test Suite Execution

### Backend Automated Tests (Pytest)
From `backend/`:
```powershell
.\venv\Scripts\python.exe -m pytest -v
```
*Expected Result:* **58/58 tests passing (100% OK)** including:
- 6 regression tests in `test_fixes.py`
- 11 RAG & ChromaDB tests in `test_rag.py`
- 8 LangGraph multi-agent orchestration tests in `test_agents.py`
- 8 Authentication & JWT tests in `test_auth.py`
- Role-based authorization, appointments, prescriptions, and reports tests.

### Frontend Component Tests (Vitest)
From `frontend/`:
```powershell
npm run test:run
```
*Expected Result:* **3/3 unit tests passing (100% OK)**.

### Frontend Production Build
From `frontend/`:
```powershell
npm run build
```
*Expected Result:* Clean production compilation into `frontend/dist/` with zero TypeScript or bundling errors.

---

## 6. Common Troubleshooting

| Issue | Root Cause | Resolution |
| :--- | :--- | :--- |
| **Port 8000 already in use** | Another Uvicorn or backend process is running | Run `.\stop.ps1` or find and terminate the process using `Get-Process python \| Stop-Process` |
| **Port 5173 already in use** | A previous Vite dev server is running | Vite will offer port 5174, or run `Get-Process node \| Stop-Process` |
| **PostgreSQL password error** | Local PostgreSQL password differs from default `.env` | Copy `backend/.env.example` to `backend/.env` and update `DATABASE_URL` with your local PostgreSQL password, or switch to SQLite: `DATABASE_URL=sqlite+aiosqlite:///./clinical_cdss.db` |
| **PowerShell script execution disabled** | Windows security policy restricts scripts | Run `Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass` in your PowerShell window |
