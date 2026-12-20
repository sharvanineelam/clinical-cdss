import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_patient_cannot_access_doctor_routes(client: AsyncClient, patient_headers: dict):
    """Patient attempting to access doctor-only endpoints receives 403."""
    response = await client.get("/api/doctors/dashboard", headers=patient_headers)
    assert response.status_code == 403
    assert "Operation not permitted" in response.json()["detail"]


@pytest.mark.asyncio
async def test_patient_cannot_access_admin_routes(client: AsyncClient, patient_headers: dict):
    """Patient attempting to access admin endpoints receives 403."""
    response = await client.get("/api/admin/stats", headers=patient_headers)
    assert response.status_code == 403


@pytest.mark.asyncio
async def test_doctor_cannot_access_admin_routes(client: AsyncClient, doctor_headers: dict):
    """Doctor attempting to access admin endpoints receives 403."""
    response = await client.get("/api/admin/stats", headers=doctor_headers)
    assert response.status_code == 403


@pytest.mark.asyncio
async def test_admin_can_access_admin_routes(client: AsyncClient, admin_headers: dict):
    """Admin successfully accesses admin-only endpoints."""
    response = await client.get("/api/admin/stats", headers=admin_headers)
    assert response.status_code == 200
    data = response.json()
    assert "total_users" in data
    assert "total_doctors" in data


@pytest.mark.asyncio
async def test_patient_data_isolation(
    client: AsyncClient,
    patient_headers: dict,
    patient2_user
):
    """Patient 1 cannot view Patient 2's medical records directly."""
    response = await client.get(
        f"/api/patients/{patient2_user.patient_profile.id}",
        headers=patient_headers,
    )
    assert response.status_code == 403
