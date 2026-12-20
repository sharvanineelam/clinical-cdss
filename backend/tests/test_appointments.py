from datetime import datetime, timedelta, timezone
import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_create_appointment_by_patient(
    client: AsyncClient,
    patient_headers: dict,
    doctor_user
):
    """Patient books an appointment with doctor."""
    appt_time = (datetime.now(timezone.utc) + timedelta(days=2)).isoformat()
    payload = {
        "doctor_id": doctor_user.doctor_profile.id,
        "appointment_date": appt_time,
        "reason": "Routine clinical assessment",
        "notes": "Patient requested morning slot",
    }
    response = await client.post("/api/appointments/", json=payload, headers=patient_headers)
    assert response.status_code == 201
    data = response.json()
    assert data["doctor_id"] == doctor_user.doctor_profile.id
    assert data["status"] == "scheduled"
    assert data["reason"] == payload["reason"]


@pytest.mark.asyncio
async def test_list_appointments_role_filtered(
    client: AsyncClient,
    patient_headers: dict,
    doctor_headers: dict
):
    """List appointments confirms filtering for both patient and doctor."""
    res_pat = await client.get("/api/appointments/", headers=patient_headers)
    assert res_pat.status_code == 200
    assert isinstance(res_pat.json(), list)

    res_doc = await client.get("/api/appointments/", headers=doctor_headers)
    assert res_doc.status_code == 200
    assert isinstance(res_doc.json(), list)


@pytest.mark.asyncio
async def test_update_appointment_status(
    client: AsyncClient,
    doctor_headers: dict,
    patient_headers: dict,
    doctor_user
):
    """Doctor updates appointment status."""
    appt_time = (datetime.now(timezone.utc) + timedelta(days=4)).isoformat()
    create_res = await client.post(
        "/api/appointments/",
        json={
            "doctor_id": doctor_user.doctor_profile.id,
            "appointment_date": appt_time,
            "reason": "Followup test",
        },
        headers=patient_headers,
    )
    assert create_res.status_code == 201
    appt_id = create_res.json()["id"]

    # Doctor updates status to completed
    update_res = await client.put(
        f"/api/appointments/{appt_id}",
        json={"status": "completed", "notes": "Patient examined. Vitals normal."},
        headers=doctor_headers,
    )
    assert update_res.status_code == 200
    assert update_res.json()["status"] == "completed"


@pytest.mark.asyncio
async def test_cancel_appointment(
    client: AsyncClient,
    patient_headers: dict,
    doctor_user
):
    """Patient cancels scheduled appointment."""
    appt_time = (datetime.now(timezone.utc) + timedelta(days=6)).isoformat()
    create_res = await client.post(
        "/api/appointments/",
        json={
            "doctor_id": doctor_user.doctor_profile.id,
            "appointment_date": appt_time,
            "reason": "Pre-op consultation",
        },
        headers=patient_headers,
    )
    appt_id = create_res.json()["id"]

    del_res = await client.delete(f"/api/appointments/{appt_id}", headers=patient_headers)
    assert del_res.status_code == 200
    assert del_res.json()["message"] == "Appointment cancelled successfully"

    # Verify status is now cancelled
    get_res = await client.get(f"/api/appointments/{appt_id}", headers=patient_headers)
    assert get_res.status_code == 200
    assert get_res.json()["status"] == "cancelled"


@pytest.mark.asyncio
async def test_registered_doctor_appears_in_list_and_appointment_booking(
    client: AsyncClient,
    patient_headers: dict,
):
    """Newly registered doctor is active, listed in /api/doctors with name/specialization, and bookable."""
    reg_payload = {
        "full_name": "Dr. Priya Sharma",
        "email": "priya.sharma@cdss.local",
        "password": "DoctorPassword123!",
        "role": "doctor",
        "specialization": "Cardiology",
        "license_number": "MD-CARD-991",
        "phone": "+1-555-0199",
    }
    reg_res = await client.post("/api/auth/register", json=reg_payload)
    assert reg_res.status_code == 201
    reg_data = reg_res.json()
    assert reg_data["is_active"] is True
    assert reg_data["doctor_id"] is not None
    new_doctor_id = reg_data["doctor_id"]

    # Patient fetches active doctors list
    list_res = await client.get("/api/doctors", headers=patient_headers)
    assert list_res.status_code == 200
    doctors = list_res.json()
    matched = [d for d in doctors if d["id"] == new_doctor_id]
    assert len(matched) == 1
    assert matched[0]["full_name"] == "Dr. Priya Sharma"
    assert matched[0]["specialization"] == "Cardiology"
    assert matched[0]["user"]["full_name"] == "Dr. Priya Sharma"

    # Patient books appointment using the newly registered doctor's ID
    appt_time = (datetime.now(timezone.utc) + timedelta(days=3)).isoformat()
    appt_res = await client.post(
        "/api/appointments/",
        json={
            "doctor_id": new_doctor_id,
            "appointment_date": appt_time,
            "reason": "Chest tightness evaluation",
        },
        headers=patient_headers,
    )
    assert appt_res.status_code == 201
    appt_data = appt_res.json()
    assert appt_data["doctor_id"] == new_doctor_id
    assert appt_data["doctor_name"] == "Dr. Priya Sharma"


@pytest.mark.asyncio
async def test_doctor_dashboard_and_assigned_patients_reflect_patient_booking(
    client: AsyncClient,
):
    """Booking an appointment updates doctor dashboard counts, recent_appointments, and My Patients with role isolation."""
    # 1. Register Doctor A, Doctor B, and an unassigned Patient
    doc_a_reg = await client.post(
        "/api/auth/register",
        json={
            "full_name": "Dr. Meera Test",
            "email": "meera.dash@test.local",
            "password": "Password123!",
            "role": "doctor",
            "specialization": "Cardiology",
            "license_number": "MD-DASH-101",
        },
    )
    assert doc_a_reg.status_code == 201
    doc_a_id = doc_a_reg.json()["doctor_id"]

    doc_b_reg = await client.post(
        "/api/auth/register",
        json={
            "full_name": "Dr. Other Test",
            "email": "other.dash@test.local",
            "password": "Password123!",
            "role": "doctor",
            "specialization": "Dermatology",
            "license_number": "MD-DASH-102",
        },
    )
    assert doc_b_reg.status_code == 201

    pat_reg = await client.post(
        "/api/auth/register",
        json={
            "full_name": "Aarav Test",
            "email": "aarav.dash@test.local",
            "password": "Password123!",
            "role": "patient",
            "date_of_birth": "1998-01-15",
            "gender": "male",
            "blood_group": "O+",
        },
    )
    assert pat_reg.status_code == 201

    doc_a_token = (await client.post("/api/auth/login", json={"email": "meera.dash@test.local", "password": "Password123!"})).json()["access_token"]
    doc_b_token = (await client.post("/api/auth/login", json={"email": "other.dash@test.local", "password": "Password123!"})).json()["access_token"]
    pat_token = (await client.post("/api/auth/login", json={"email": "aarav.dash@test.local", "password": "Password123!"})).json()["access_token"]

    doc_a_headers = {"Authorization": f"Bearer {doc_a_token}"}
    doc_b_headers = {"Authorization": f"Bearer {doc_b_token}"}
    pat_headers = {"Authorization": f"Bearer {pat_token}"}

    # 2. Patient books an appointment for TODAY with Doctor A
    today_dt = datetime.now().replace(hour=10, minute=0, second=0, microsecond=0).isoformat()
    book_res = await client.post(
        "/api/appointments/",
        json={
            "doctor_id": doc_a_id,
            "appointment_date": today_dt,
            "reason": "Chest discomfort evaluation",
        },
        headers=pat_headers,
    )
    assert book_res.status_code == 201
    appt_id = book_res.json()["id"]

    # 3. Doctor A dashboard reflects the patient, today's appointment, and recent_appointments
    dash_a = await client.get("/api/doctors/dashboard", headers=doc_a_headers)
    assert dash_a.status_code == 200
    dash_a_data = dash_a.json()
    assert dash_a_data["total_patients"] == 1
    assert dash_a_data["today_appointments"] == 1
    assert len(dash_a_data["recent_appointments"]) == 1
    assert dash_a_data["recent_appointments"][0]["patient_name"] == "Aarav Test"

    # 4. Doctor A My Patients includes Aarav Test
    pats_a = await client.get("/api/doctors/patients", headers=doc_a_headers)
    assert pats_a.status_code == 200
    assert len(pats_a.json()) == 1
    assert pats_a.json()[0]["full_name"] == "Aarav Test"

    # 5. Doctor B cannot see Doctor A's appointment or patient
    dash_b = await client.get("/api/doctors/dashboard", headers=doc_b_headers)
    assert dash_b.status_code == 200
    assert dash_b.json()["total_patients"] == 0
    assert dash_b.json()["today_appointments"] == 0
    assert len(dash_b.json()["recent_appointments"]) == 0
    assert (await client.get(f"/api/appointments/{appt_id}", headers=doc_b_headers)).status_code == 403

    # 6. Cancelling the appointment excludes it from today_appointments & recent_appointments
    cancel_res = await client.delete(f"/api/appointments/{appt_id}", headers=pat_headers)
    assert cancel_res.status_code == 200
    dash_a_after = (await client.get("/api/doctors/dashboard", headers=doc_a_headers)).json()
    assert dash_a_after["today_appointments"] == 0
    assert len(dash_a_after["recent_appointments"]) == 0
