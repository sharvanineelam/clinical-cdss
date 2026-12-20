# An Adaptive Multi-Agent LLM Framework for Evidence-Based Clinical Decision Support System (CDSS) Using RAG

[![Python](https://img.shields.io/badge/Python-3.11-blue.svg)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.111-green.svg)](https://fastapi.tiangolo.com/)
[![React](https://img.shields.io/badge/React-18-cyan.svg)](https://react.dev/)
[![LangGraph](https://img.shields.io/badge/LangGraph-0.1.5-orange.svg)](https://langchain-ai.github.io/langgraph/)
[![ChromaDB](https://img.shields.io/badge/ChromaDB-Vector_Store-purple.svg)](https://www.trychroma.com/)
[![Tests](https://img.shields.io/badge/Tests-52%2F52%20Passing%20(100%25)-brightgreen.svg)]()

A robust, enterprise-grade Clinical Decision Support System (CDSS) designed for final-year B.Tech CSE major projects. Combines multi-agent orchestration via **LangGraph**, evidence-anchored retrieval with **ChromaDB (RAG)**, **FastAPI** backend with asynchronous **SQLAlchemy 2.0** and **PostgreSQL**, and a healthcare professional **React 18** dashboard with role-based workflows for **Doctors**, **Patients**, and **Administrators**.

---

## 🏥 Key Features by Role

### 👨‍⚕️ Doctor Portal
- **Clinical Dashboard:** Real-time patient counts, scheduled appointments, and pending consultation reviews.
- **Assigned Patient Registry:** Detailed patient medical histories, chronic condition tracking, and allergy alerts.
- **CDSS Multi-Agent Console:** Input clinical symptoms and case descriptions to run the 6-agent LangGraph reasoning loop.
- **Evidence Attribution:** Inspect exact source passages, guideline titles, and cosine similarity scores retrieved from ChromaDB.
- **Doctor-in-the-Loop Assessment:** Review, modify, approve, or reject AI-generated clinical suggestions and record final clinician notes.
- **Digital Prescriptions:** Issue structured prescriptions with medications, dosages, frequency, and instructions.

### 🧑‍💼 Patient Portal
- **Patient Health Dashboard:** View active conditions, assigned primary care physician, and upcoming visits.
- **Interactive Symptom Checker:** Submit symptoms and severity ratings securely.
- **Diagnostic Report Repository:** Upload clinical lab tests and medical PDFs with automated text extraction.
- **Prescription & Consultation Records:** View doctor-approved recommendations, medical history, and prescribed therapies.

### 🛡️ Admin & Governance Portal
- **Operational Metrics:** Aggregated platform counts for users, physicians, appointments, and knowledge documents.
- **Account Directory & RBAC:** Activate, suspend, or reassign system authorization roles.
- **Clinical Knowledge Repository:** Upload clinical practice guideline PDFs/TXTs, trigger chunking, and index vectors in ChromaDB.
- **Regulatory Audit Log Stream:** Immutable log of system events, authentication, role changes, and IP addresses.
- **Live System Health Probes:** Real-time health checks of FastAPI, PostgreSQL, ChromaDB, and the LLM engine.

---

## 🧠 Multi-Agent LangGraph Architecture

The clinical reasoning loop executes a 6-node state graph:

1. **Patient Context Agent:** Ingests authorized EHR data, active medications, and documented allergies.
2. **Safety Triage Agent:** Scans for life-threatening acute red flags (e.g. crushing chest pain, anaphylaxis).
3. **Evidence Retrieval Agent (RAG):** Performs similarity search against ChromaDB for clinical practice guidelines.
4. **Clinical Analysis Agent:** Synthesizes patient presentation against retrieved medical guidelines.
5. **Safety & Validation Agent:** Cross-references contraindications and flags unverified statements.
6. **Recommendation & Explanation Agent:** Produces a structured, doctor-reviewable summary.

---

## ⚡ Quick Start on Windows

### 1. Prerequisites
- **Python 3.11+** installed (`python --version`)
- **Node.js 18+ or 20+** installed (`node --version`)
- **PostgreSQL 16** (or use SQLite fallback in `backend/.env`)

### 2. Backend Setup
```powershell
cd backend
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install --upgrade pip
pip install -r requirements.txt

# Create .env from template
Copy-Item .env.example .env

# Run database migrations and seed default demo accounts
alembic upgrade head
python seed_data.py

# Start FastAPI server
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

### 3. Frontend Setup
In a new PowerShell terminal:
```powershell
cd frontend
npm install
npm run dev
```

Visit the application in your browser: **http://localhost:5173**

---

## 🔑 Default Synthetic Credentials (Pre-seeded)

| Role | Email | Password | Primary Workflow |
| :--- | :--- | :--- | :--- |
| **Administrator** | `admin@cdss.local` | `Admin123!@#` | Governance, User Management, RAG Document Ingestion |
| **Doctor** | `dr.smith@cdss.local` | `Doctor123!@#` | Patient Care, CDSS Multi-Agent Analysis, Prescriptions |
| **Doctor 2** | `dr.jones@cdss.local` | `Doctor123!@#` | Pulmonology Consultations, Appointments |
| **Patient** | `james.patient@cdss.local` | `Patient123!@#` | Symptom Checker, Lab Uploads, Health Records |

---

## 🧪 Automated Testing

### Backend Unit & Integration Tests (100% Passing):
```powershell
cd backend
.\venv\Scripts\python.exe -m pytest -v
# Output: 52 passed in 104s
```

### Frontend Component Tests:
```powershell
cd frontend
npm run test:run
# Output: 3 passed
```

### Frontend Production Build:
```powershell
cd frontend
npm run build
# Output: 441 modules transformed, built in 3.36s
```

---

## 📁 Repository Structure

```text
clinical-cdss/
├── README.md                          # Master documentation & quickstart
├── PROJECT_STATUS.md                  # Detailed engineering milestone checklist
├── .gitignore                         # Standard git excludes
├── docker-compose.yml                 # Optional Docker deployment
├── check.ps1                          # Automated diagnostics script
├── start.ps1                          # Windows one-click dual-service launch script
├── stop.ps1                           # Windows port cleanup script
├── docs/                              # Comprehensive architectural guides
│   ├── architecture.md                # System topology and diagrams
│   ├── installation.md                # Detailed setup manual
│   ├── execution-guide.md             # Beginner-friendly step-by-step Windows instructions
│   ├── database-guide.md              # Schema models, ER diagram, Alembic migrations
│   ├── api-guide.md                   # REST API documentation
│   ├── rag-guide.md                   # RAG pipeline, embeddings, ChromaDB
│   ├── multi-agent-guide.md           # LangGraph state machine and nodes
│   ├── FEATURE_FILE_MAP.md            # Feature-to-file path mapping
│   ├── TEST_REPORT.md                 # Test execution logs and verification summary
│   └── troubleshooting.md             # Common errors and resolutions
├── knowledge_docs/                    # Sample clinical practice guidelines
│   ├── cardiology_clinical_guidelines.txt
│   └── respiratory_asthma_copd_guidelines.txt
├── sample_data/                       # Synthetic clinical test records
│   ├── synthetic_patients.json
│   └── sample_clinical_report.txt
├── backend/                           # FastAPI Backend Application
│   ├── requirements.txt               # Pinned Python dependencies
│   ├── alembic.ini                    # Alembic configuration
│   ├── .env.example                   # Backend environment template
│   ├── seed_data.py                   # Demo database seeder
│   ├── alembic/                       # Migration scripts
│   ├── app/                           # Core FastAPI codebase
│   └── tests/                         # Pytest test suite (52 tests)
└── frontend/                          # React 18 + Vite Frontend Application
    ├── package.json                   # Pinned NPM dependencies
    ├── vite.config.js                 # Vite & Vitest configuration
    ├── index.html                     # HTML5 entrypoint
    ├── src/                           # React source code
    └── dist/                          # Verified production build
```

---

## ⚖️ Clinical Disclaimer
This software is an educational and clinical decision support system prototype created for academic verification. It is intended to assist and provide evidence-attributed observations to licensed medical practitioners. It is not an autonomous medical device and does not replace qualified clinical diagnosis.
