import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_health_endpoint(client: AsyncClient):
    """GET /api/health returns database, vector store, and overall status."""
    response = await client.get("/api/health")
    assert response.status_code == 200
    data = response.json()
    assert "status" in data
    assert "database" in data
    assert data["database"] == "connected"
    assert "vector_store" in data


@pytest.mark.asyncio
async def test_api_root_endpoint(client: AsyncClient):
    """GET / returns service metadata and documentation links."""
    response = await client.get("/")
    assert response.status_code == 200
    data = response.json()
    assert data["service"] == "Clinical Decision Support System (CDSS) API"
    assert data["version"] == "1.0.0"
    assert "documentation" in data
