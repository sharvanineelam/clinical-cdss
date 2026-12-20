import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_admin_get_system_stats(client: AsyncClient, admin_headers: dict):
    """Admin retrieves platform aggregated statistics."""
    response = await client.get("/api/admin/stats", headers=admin_headers)
    assert response.status_code == 200
    data = response.json()
    assert "total_users" in data
    assert "total_doctors" in data
    assert "total_patients" in data
    assert "total_prescriptions" in data


@pytest.mark.asyncio
async def test_admin_list_users(client: AsyncClient, admin_headers: dict):
    """Admin lists registered users with optional role filtering."""
    response = await client.get("/api/admin/users", headers=admin_headers)
    assert response.status_code == 200
    users = response.json()
    assert isinstance(users, list)
    assert len(users) >= 1


@pytest.mark.asyncio
async def test_admin_activate_deactivate_user(client: AsyncClient, admin_headers: dict, patient2_user):
    """Admin deactivates and subsequently reactivates a user account."""
    target_id = patient2_user.id

    # Deactivate
    deact_res = await client.put(f"/api/admin/users/{target_id}/deactivate", headers=admin_headers)
    assert deact_res.status_code == 200
    assert deact_res.json()["is_active"] is False

    # Reactivate
    act_res = await client.put(f"/api/admin/users/{target_id}/activate", headers=admin_headers)
    assert act_res.status_code == 200
    assert act_res.json()["is_active"] is True


@pytest.mark.asyncio
async def test_non_admin_forbidden_on_admin_endpoints(client: AsyncClient, patient_headers: dict, doctor_headers: dict):
    """Doctors and patients are forbidden from admin endpoints."""
    res1 = await client.get("/api/admin/users", headers=patient_headers)
    assert res1.status_code == 403

    res2 = await client.get("/api/admin/users", headers=doctor_headers)
    assert res2.status_code == 403
