import io
import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_upload_invalid_file_type(client: AsyncClient, patient_headers: dict):
    """Uploading non-PDF file returns 400."""
    files = {"file": ("report.txt", b"plain text report", "text/plain")}
    data = {"report_type": "Blood Test"}
    response = await client.post("/api/reports/upload", files=files, data=data, headers=patient_headers)
    assert response.status_code == 400
    assert "Invalid file type" in response.json()["detail"]


@pytest.mark.asyncio
async def test_upload_valid_pdf_report(client: AsyncClient, patient_headers: dict):
    """Uploading valid PDF file creates MedicalReport record."""
    # Create minimal valid PDF header
    fake_pdf = b"%PDF-1.4\n1 0 obj\n<<\n/Type /Catalog\n>>\nendobj\ntrailer\n<<\n/Root 1 0 R\n>>\n%%EOF"
    files = {"file": ("blood_work.pdf", fake_pdf, "application/pdf")}
    data = {"report_type": "Complete Blood Count"}

    response = await client.post("/api/reports/upload", files=files, data=data, headers=patient_headers)
    assert response.status_code == 201
    res_data = response.json()
    assert res_data["file_name"] == "blood_work.pdf"
    assert res_data["report_type"] == "Complete Blood Count"
    assert "id" in res_data


@pytest.mark.asyncio
async def test_list_reports_by_role(client: AsyncClient, patient_headers: dict, doctor_headers: dict):
    """List reports for patient and doctor."""
    pat_res = await client.get("/api/reports/", headers=patient_headers)
    assert pat_res.status_code == 200
    assert isinstance(pat_res.json(), list)

    doc_res = await client.get("/api/reports/", headers=doctor_headers)
    assert doc_res.status_code == 200
    assert isinstance(doc_res.json(), list)
