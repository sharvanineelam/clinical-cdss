import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_doctor_creates_prescription(
    client: AsyncClient,
    doctor_headers: dict,
    patient_user
):
    """Doctor successfully writes prescription."""
    payload = {
        "patient_id": patient_user.patient_profile.id,
        "medications": [
            {"name": "Amoxicillin", "dosage": "500mg", "frequency": "TID", "duration": "7 days"},
            {"name": "Paracetamol", "dosage": "650mg", "frequency": "PRN", "duration": "5 days"},
        ],
        "diagnosis": "Acute Bacterial Sinusitis",
        "notes": "Drink plenty of warm fluids.",
    }
    response = await client.post("/api/prescriptions/", json=payload, headers=doctor_headers)
    assert response.status_code == 201
    data = response.json()
    assert data["diagnosis"] == payload["diagnosis"]
    assert len(data["medications"]) == 2
    assert data["medications"][0]["name"] == "Amoxicillin"


@pytest.mark.asyncio
async def test_patient_views_own_prescriptions(
    client: AsyncClient,
    doctor_headers: dict,
    patient_headers: dict,
    patient_user
):
    """Patient retrieves list of own prescribed medications."""
    # Doctor issues prescription first
    await client.post(
        "/api/prescriptions/",
        json={
            "patient_id": patient_user.patient_profile.id,
            "medications": [{"name": "Cetirizine", "dosage": "10mg", "frequency": "QD", "duration": "14 days"}],
            "diagnosis": "Allergic Rhinitis",
        },
        headers=doctor_headers,
    )

    response = await client.get("/api/prescriptions/", headers=patient_headers)
    assert response.status_code == 200
    prescriptions = response.json()
    assert isinstance(prescriptions, list)
    assert len(prescriptions) >= 1


@pytest.mark.asyncio
async def test_patient_cannot_create_prescription(
    client: AsyncClient,
    patient_headers: dict,
    patient_user
):
    """Patient attempting to create a prescription receives 403."""
    payload = {
        "patient_id": patient_user.patient_profile.id,
        "medications": [{"name": "SelfMed", "dosage": "100mg", "frequency": "daily", "duration": "3 days"}],
        "diagnosis": "Self-diagnosed headache",
    }
    response = await client.post("/api/prescriptions/", json=payload, headers=patient_headers)
    assert response.status_code == 403
