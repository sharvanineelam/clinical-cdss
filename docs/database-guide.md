# Clinical CDSS - Database Architecture & Migration Guide

## 1. Database Specifications
- **Target Engine:** PostgreSQL 16 (or SQLite development fallback)
- **Database Name:** `clinical_cdss_db`
- **Application User:** `clinical_cdss_app`
- **ORM:** SQLAlchemy 2.0 (AsyncIO engine with `asyncpg` driver; synchronous engine with `psycopg2` driver)
- **Schema Migration Tool:** Alembic

---

## 2. Relational Schema Architecture

```mermaid
erDiagram
    USERS ||--o| DOCTOR_PROFILES : "has one"
    USERS ||--o| PATIENT_PROFILES : "has one"
    USERS ||--o{ AUDIT_LOGS : "generates"
    USERS ||--o{ KNOWLEDGE_DOCUMENTS : "uploads"
    
    DOCTOR_PROFILES ||--o{ PATIENT_PROFILES : "assigned to"
    DOCTOR_PROFILES ||--o{ APPOINTMENTS : "conducts"
    DOCTOR_PROFILES ||--o{ PRESCRIPTIONS : "issues"
    DOCTOR_PROFILES ||--o{ CONSULTATIONS : "reviews"
    
    PATIENT_PROFILES ||--o{ APPOINTMENTS : "books"
    PATIENT_PROFILES ||--o{ MEDICAL_HISTORIES : "records"
    PATIENT_PROFILES ||--o{ MEDICAL_REPORTS : "uploads"
    PATIENT_PROFILES ||--o{ PRESCRIPTIONS : "receives"
    PATIENT_PROFILES ||--o{ CONSULTATIONS : "undergoes"
```

### Table Dictionary
1. `users`: System authentication accounts (id, email, hashed_password, full_name, role, is_active, created_at, updated_at).
2. `doctor_profiles`: Physician credentials (specialization, license_number, department, phone, bio, years_of_experience).
3. `patient_profiles`: Patient demographics (date_of_birth, gender, blood_group, allergies, emergency_contact, assigned_doctor_id).
4. `appointments`: Clinic appointments (patient_id, doctor_id, appointment_date, reason, notes, status).
5. `medical_histories`: Documented past conditions and diagnoses (condition_name, diagnosis_date, status, notes).
6. `medical_reports`: Diagnostic lab tests & uploaded PDF reports (filename, original_filename, file_type, file_size, extracted_text).
7. `prescriptions`: Medication orders (medications JSON, diagnosis, notes, is_active).
8. `consultations`: Clinical CDSS consultation encounters (symptoms, doctor_notes, cdss_result JSON, doctor_assessment).
9. `knowledge_documents`: Evidence guidelines indexed in ChromaDB (filename, original_filename, chunk_count, status).
10. `audit_logs`: Regulatory audit log entries (action, resource_type, resource_id, details, ip_address, timestamp).

---

## 3. Migration Commands

To apply the schema migrations:
```powershell
cd backend
.\venv\Scripts\alembic upgrade head
```

To create a new migration after editing models:
```powershell
.\venv\Scripts\alembic revision --autogenerate -m "describe_changes"
```
