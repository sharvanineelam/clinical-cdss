"""Regression test suite for recent bug fixes:
1. Trailing slash neutrality (no 307 redirects across primary routes)
2. Doctor profile retrieval & update persistence
3. Patient profile retrieval & update persistence
4. Medical history dual-field support (condition vs condition_name) and ID resolution
5. Patient symptom submission triggering CDSS analysis
6. Admin CLI bootstrap idempotency
"""

import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.models.user import User
from app.models.doctor import DoctorProfile
from app.models.patient import PatientProfile
from app.models.consultation import Consultation
from scripts.create_admin import create_or_update_admin


@pytest.mark.asyncio
async def test_trailing_slash_neutrality(
    client: AsyncClient,
    doctor_headers: dict,
    patient_headers: dict,
    admin_headers: dict,
):
    """Verify that calling endpoints without trailing slashes does NOT result in 307 redirects."""
    routes_to_test = [
        ("/api/appointments", doctor_headers),
        ("/api/consultations", doctor_headers),
        ("/api/prescriptions", doctor_headers),
        ("/api/knowledge", doctor_headers),
        ("/api/patients", doctor_headers),
        ("/api/doctors", doctor_headers),
        ("/api/reports", doctor_headers),
    ]

    for path, headers in routes_to_test:
        resp = await client.get(path, headers=headers)
        assert resp.status_code != 307, f"Endpoint '{path}' returned 307 redirect instead of direct response"
        assert resp.status_code == 200, f"Endpoint '{path}' failed with status {resp.status_code}"


@pytest.mark.asyncio
async def test_doctor_profile_get_and_persistence(
    client: AsyncClient,
    doctor_headers: dict,
    doctor_user: User,
    db_session: AsyncSession,
):
    """Verify doctor profile retrieval, update, and database persistence."""
    # 1. GET profile
    get_res = await client.get("/api/doctors/profile", headers=doctor_headers)
    assert get_res.status_code == 200
    profile_data = get_res.json()
    assert profile_data["user_id"] == doctor_user.id
    assert profile_data["specialization"] == "Cardiology"

    # 2. PUT profile updates
    update_payload = {
        "full_name": "Dr. Alice Smith Updated",
        "phone": "+1-555-987-6543",
        "specialization": "Interventional Cardiology",
        "license_number": "LIC-CARDIO-9999",
        "experience_years": 16,
        "bio": "Specialist in advanced catheterization and preventive cardiology.",
    }
    put_res = await client.put("/api/doctors/profile", json=update_payload, headers=doctor_headers)
    assert put_res.status_code == 200
    updated_data = put_res.json()
    assert updated_data["user"]["full_name"] == "Dr. Alice Smith Updated"
    assert updated_data["phone"] == "+1-555-987-6543"
    assert updated_data["specialization"] == "Interventional Cardiology"
    assert updated_data["license_number"] == "LIC-CARDIO-9999"
    assert updated_data["years_of_experience"] == 16
    assert updated_data["experience_years"] == 16
    assert updated_data["bio"] == "Specialist in advanced catheterization and preventive cardiology."

    # 3. Reload GET profile to verify persistence
    reload_res = await client.get("/api/doctors/profile", headers=doctor_headers)
    assert reload_res.status_code == 200
    persisted_data = reload_res.json()
    assert persisted_data["user"]["full_name"] == "Dr. Alice Smith Updated"
    assert persisted_data["specialization"] == "Interventional Cardiology"
    assert persisted_data["years_of_experience"] == 16
    assert persisted_data["phone"] == "+1-555-987-6543"


@pytest.mark.asyncio
async def test_patient_profile_get_and_persistence(
    client: AsyncClient,
    patient_headers: dict,
    patient_user: User,
    db_session: AsyncSession,
):
    """Verify patient profile retrieval, update, and database persistence."""
    # 1. GET profile
    get_res = await client.get("/api/patients/profile", headers=patient_headers)
    assert get_res.status_code == 200
    profile_data = get_res.json()
    assert profile_data["user_id"] == patient_user.id

    # 2. PUT profile updates
    update_payload = {
        "full_name": "Jane Patient Doe",
        "phone": "+1-555-432-1098",
        "date_of_birth": "1992-06-15",
        "gender": "female",
        "blood_group": "A+",
        "address": "456 Healthcare Blvd, Suite 200",
        "emergency_contact": "John Doe (+1-555-000-1111)",
        "allergies": "Sulfa drugs, Latex",
    }
    put_res = await client.put("/api/patients/profile", json=update_payload, headers=patient_headers)
    assert put_res.status_code == 200
    updated_data = put_res.json()
    assert updated_data["user"]["full_name"] == "Jane Patient Doe"
    assert updated_data["phone"] == "+1-555-432-1098"
    assert updated_data["blood_group"] == "A+"
    assert updated_data["allergies"] == "Sulfa drugs, Latex"
    assert updated_data["address"] == "456 Healthcare Blvd, Suite 200"

    # 3. Reload GET profile to verify persistence
    reload_res = await client.get("/api/patients/profile", headers=patient_headers)
    assert reload_res.status_code == 200
    persisted_data = reload_res.json()
    assert persisted_data["user"]["full_name"] == "Jane Patient Doe"
    assert persisted_data["blood_group"] == "A+"
    assert persisted_data["allergies"] == "Sulfa drugs, Latex"


@pytest.mark.asyncio
async def test_medical_history_dual_field_support(
    client: AsyncClient,
    patient_headers: dict,
    patient_user: User,
):
    """Verify medical history creation using 'condition' or 'condition_name' and query by patient ID."""
    # 1. Create with 'condition'
    payload1 = {
        "condition": "Hypertension Stage 1",
        "diagnosis_date": "2023-01-10",
        "status": "active",
        "notes": "Controlled with diet and exercise.",
    }
    res1 = await client.post("/api/medical-history", json=payload1, headers=patient_headers)
    assert res1.status_code == 201
    data1 = res1.json()
    assert data1["condition_name"] == "Hypertension Stage 1"
    assert data1["condition"] == "Hypertension Stage 1"

    # 2. Create with 'condition_name'
    payload2 = {
        "condition_name": "Type 2 Diabetes Mellitus",
        "diagnosis_date": "2022-05-20",
        "status": "active",
        "treatment": "Metformin 500mg daily",
    }
    res2 = await client.post("/api/medical-history/", json=payload2, headers=patient_headers)
    assert res2.status_code == 201
    data2 = res2.json()
    assert data2["condition_name"] == "Type 2 Diabetes Mellitus"
    assert data2["condition"] == "Type 2 Diabetes Mellitus"

    # 3. Query using user_id
    query_by_user_res = await client.get(f"/api/medical-history/patient/{patient_user.id}", headers=patient_headers)
    assert query_by_user_res.status_code == 200
    records = query_by_user_res.json()
    assert len(records) >= 2
    names = [r["condition_name"] for r in records]
    assert "Hypertension Stage 1" in names
    assert "Type 2 Diabetes Mellitus" in names


@pytest.mark.asyncio
async def test_patient_symptom_submission_cdss(
    client: AsyncClient,
    patient_headers: dict,
    patient_user: User,
):
    """Verify submitting symptoms executes automated CDSS analysis and returns structured guidance."""
    payload = {
        "symptoms": "Experiencing persistent fever, non-productive cough, and mild sore throat.",
        "severity": "mild",
        "duration": "1-3 days",
    }
    res = await client.post("/api/patients/symptoms", json=payload, headers=patient_headers)
    assert res.status_code == 201
    data = res.json()
    assert data["status"] in ("pending", "analyzed")
    assert data["ai_recommendation"] is not None
    assert len(data["ai_recommendation"]) > 10
    assert not data["ai_recommendation"].strip().startswith("{'patient_id'")

    # Verify structured analysis object exists for the frontend
    analysis = data.get("analysis") or data.get("cdss_result")
    assert analysis is not None
    assert "triage_level" in analysis
    assert "summary" in analysis
    assert analysis["patient_reported_severity"] == "mild"
    assert analysis["system_assessed_severity"] == "mild"
    assert analysis["duration"] == "1-3 days"
    assert "evidence_message" in analysis


@pytest.mark.asyncio
async def test_admin_bootstrap_cli():
    """Verify administrator creation script functions idempotently."""
    test_db_url = "sqlite+aiosqlite:///:memory:"
    res1 = await create_or_update_admin("test.admin@cdss.local", "AdminSecret123!", "CLI Superadmin", db_url=test_db_url)
    assert res1 is True

    # Idempotent second run
    res2 = await create_or_update_admin("test.admin@cdss.local", "NewAdminSecret456!", "CLI Superadmin Updated", db_url=test_db_url)
    assert res2 is True
