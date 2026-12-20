# Clinical CDSS - REST API Reference & Specification

All endpoints are hosted by the FastAPI backend server under the `/api` prefix. Interactive OpenAPI documentation is accessible at `/docs` (Swagger UI) and `/redoc` (ReDoc).

---

## 1. Authentication Endpoints (`/api/auth`)

### `POST /api/auth/register`
- **Access:** Public (Self-registration allowed for `patient` and `doctor` roles; `admin` registration prohibited publicly).
- **Body:**
  ```json
  {
    "email": "doctor@hospital.org",
    "password": "SecurePassword123!",
    "full_name": "Dr. Sarah Connor",
    "role": "doctor"
  }
  ```
- **Response:** HTTP 201 Created with sanitized `UserResponse`.

### `POST /api/auth/login`
- **Access:** Public.
- **Body:** `{"email": "...", "password": "..."}`
- **Response:** HTTP 200 OK with `{"access_token": "...", "token_type": "bearer", "user": {...}}`.

### `GET /api/auth/me`
- **Access:** Authenticated (Bearer Token required).
- **Response:** HTTP 200 OK with authenticated user profile and roles.

---

## 2. Clinical Decision Support System (`/api/cdss`)

### `POST /api/cdss/analyze`
- **Access:** Doctor, Admin.
- **Body:**
  ```json
  {
    "patient_id": 1,
    "symptoms": "3-day history of dry cough and exertional dyspnea",
    "additional_notes": "No history of fever"
  }
  ```
- **Response:** Full 6-node multi-agent analysis summary, triage classification, and evidence citations from ChromaDB.

---

## 3. Patient Medical Endpoints (`/api/patients`)

- `GET /api/patients` — List assigned patients (Doctor/Admin).
- `GET /api/patients/{id}` — Get patient detail (Role-isolated).
- `POST /api/patients/symptoms` — Submit symptoms (Patient).
- `PUT /api/patients/profile` — Update medical profile (Patient).

---

## 4. Prescriptions (`/api/prescriptions`)

- `GET /api/prescriptions` — List prescriptions (Patient views own; Doctor views issued).
- `POST /api/prescriptions` — Author prescription (Doctor only).

---

## 5. Knowledge Management (`/api/knowledge`)

- `GET /api/knowledge` — List all indexed guideline documents.
- `POST /api/knowledge/upload` — Upload guideline PDF/TXT (Admin only).
- `POST /api/knowledge/{id}/process` — Trigger chunking and vector store ingestion.
- `DELETE /api/knowledge/{id}` — Remove document from knowledge repository.

---

## 6. Administration & Governance (`/api/admin`)

- `GET /api/admin/stats` — Aggregated operational statistics.
- `GET /api/admin/users` — User directory with role and status filtering.
- `PUT /api/admin/users/{id}/activate` — Activate user account.
- `PUT /api/admin/users/{id}/deactivate` — Suspend user account.
- `PUT /api/admin/users/{id}/role` — Reassign system authorization role.
- `GET /api/admin/audit-logs` — Query paginated immutable audit log records.
- `GET /api/admin/ai-status` — Health diagnostics for LLM, vector store, and embeddings.
