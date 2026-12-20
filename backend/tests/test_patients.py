import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_update_patient_profile(client: AsyncClient, patient_headers: dict):
    """Patient updates own profile attributes."""
    update_data = {
        "gender": "Female",
        "blood_group": "AB+",
        "phone": "+1-555-9876",
        "address": "999 Health St, Suite 4",
        "allergies": "Sulfa drugs",
    }
    response = await client.put("/api/patients/profile", json=update_data, headers=patient_headers)
    assert response.status_code == 200
    data = response.json()
    assert data["blood_group"] == "AB+"
    assert data["allergies"] == "Sulfa drugs"
    assert data["phone"] == "+1-555-9876"


@pytest.mark.asyncio
async def test_get_patient_dashboard(client: AsyncClient, patient_headers: dict):
    """Patient retrieves own dashboard summary."""
    response = await client.get("/api/patients/dashboard", headers=patient_headers)
    assert response.status_code == 200
    data = response.json()
    assert "total_appointments" in data
    assert "active_prescriptions" in data
    assert "total_reports" in data


@pytest.mark.asyncio
async def test_submit_symptoms(client: AsyncClient, patient_headers: dict):
    """Patient submits symptoms to create a new consultation."""
    payload = {
        "symptoms": "Persistent dry cough, mild fever 38.2C, and chest tightness for 3 days."
    }
    response = await client.post("/api/patients/symptoms", json=payload, headers=patient_headers)
    assert response.status_code == 201
    data = response.json()
    assert data["symptoms"] == payload["symptoms"]
    assert data["status"] == "pending"
    assert "id" in data


@pytest.mark.asyncio
async def test_list_patients_by_doctor(
    client: AsyncClient,
    doctor_headers: dict,
    patient_user
):
    """Doctor retrieves assigned patients."""
    response = await client.get("/api/patients/", headers=doctor_headers)
    assert response.status_code == 200
    patients = response.json()
    assert isinstance(patients, list)
    # The patient_user was assigned to this doctor in conftest fixture
    patient_ids = [p["id"] for p in patients]
    assert patient_user.patient_profile.id in patient_ids
