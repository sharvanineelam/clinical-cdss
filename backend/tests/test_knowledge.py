import io
import pytest
import pymupdf
from httpx import AsyncClient


def _make_sample_pdf_bytes(text: str) -> bytes:
    """Create a valid in-memory PDF containing clinical text using PyMuPDF."""
    doc = pymupdf.open()
    page = doc.new_page()
    page.insert_text((72, 72), text)
    pdf_bytes = doc.tobytes()
    doc.close()
    return pdf_bytes


@pytest.mark.asyncio
async def test_knowledge_pdf_upload_process_search_and_delete(
    client: AsyncClient,
    admin_headers: dict,
    doctor_headers: dict,
    patient_headers: dict,
):
    """Verify Admin PDF upload, PyMuPDF/ChromaDB indexing, Doctor semantic search with attribution, and RBAC."""
    pdf_content = _make_sample_pdf_bytes(
        "WHO Clinical Guideline: Hypertension management in adults recommends "
        "thiazide diuretics, ACE inhibitors, or calcium channel blockers as first-line therapy "
        "when blood pressure is >= 140/90 mmHg."
    )

    # 1. Patient cannot upload or search knowledge repository
    pat_upload = await client.post(
        "/api/knowledge/upload",
        files={"file": ("who_htn.pdf", io.BytesIO(pdf_content), "application/pdf")},
        headers=patient_headers,
    )
    assert pat_upload.status_code == 403

    pat_search = await client.get("/api/knowledge/search?q=hypertension", headers=patient_headers)
    assert pat_search.status_code == 403

    # 2. Doctor CAN upload and index a clinical PDF, but CANNOT delete shared documents
    doc_pdf = _make_sample_pdf_bytes(
        "AHA Stroke Prevention Guideline: Antiplatelet therapy and blood pressure control "
        "reduce recurrent ischemic stroke risk in high-risk neurology patients."
    )
    doc_upload = await client.post(
        "/api/knowledge/upload",
        files={"file": ("aha_stroke_doc.pdf", io.BytesIO(doc_pdf), "application/pdf")},
        data={
            "title": "AHA Stroke Prevention Guideline",
            "category": "Neurology",
            "source_reference": "AHA/ASA Guideline",
            "description": "Neurology stroke prevention protocol",
        },
        headers=doctor_headers,
    )
    assert doc_upload.status_code == 201
    doc_uploaded_data = doc_upload.json()
    assert doc_uploaded_data["title"] == "AHA Stroke Prevention Guideline"
    assert doc_uploaded_data["category"] == "Neurology"
    assert doc_uploaded_data["uploaded_by_name"] is not None
    doc_uploaded_id = doc_uploaded_data["id"]

    # Duplicate upload rejected
    dup_upload = await client.post(
        "/api/knowledge/upload",
        files={"file": ("aha_stroke_doc.pdf", io.BytesIO(doc_pdf), "application/pdf")},
        headers=doctor_headers,
    )
    assert dup_upload.status_code == 400

    # Doctor triggers processing & indexing into ChromaDB
    doc_proc = await client.post(f"/api/knowledge/{doc_uploaded_id}/process", headers=doctor_headers)
    assert doc_proc.status_code == 200
    assert doc_proc.json()["status"] == "processed"
    assert doc_proc.json()["chunk_count"] >= 1

    # Doctor searches their newly uploaded document
    doc_search = await client.get(
        "/api/knowledge/search",
        params={"q": "ischemic stroke antiplatelet neurology"},
        headers=doctor_headers,
    )
    assert doc_search.status_code == 200
    assert "aha_stroke_doc.pdf" in [c["source_document"] for c in doc_search.json()["chunks"]]

    # Doctor cannot delete shared knowledge documents (Admin only)
    doc_del = await client.delete(f"/api/knowledge/{doc_uploaded_id}", headers=doctor_headers)
    assert doc_del.status_code == 403

    # Admin cleans up doctor-uploaded test doc
    assert (await client.delete(f"/api/knowledge/{doc_uploaded_id}", headers=admin_headers)).status_code == 200

    # 3. Admin uploads PDF
    upload_res = await client.post(
        "/api/knowledge/upload",
        files={"file": ("who_htn_test.pdf", io.BytesIO(pdf_content), "application/pdf")},
        data={"description": "WHO Hypertension Guideline Test"},
        headers=admin_headers,
    )
    assert upload_res.status_code == 201
    doc_data = upload_res.json()
    doc_id = doc_data["id"]
    assert doc_data["status"] == "uploaded"

    # 4. Admin processes & indexes PDF into ChromaDB
    proc_res = await client.post(f"/api/knowledge/{doc_id}/process", headers=admin_headers)
    assert proc_res.status_code == 200
    proc_data = proc_res.json()
    assert proc_data["status"] == "processed"
    assert proc_data["chunk_count"] >= 1

    # 5. Doctor searches Knowledge Base and gets source-attributed chunk
    search_res = await client.get(
        "/api/knowledge/search",
        params={"q": "hypertension first-line ACE inhibitors"},
        headers=doctor_headers,
    )
    assert search_res.status_code == 200
    search_data = search_res.json()
    assert search_data["has_results"] is True
    assert search_data["total_results"] >= 1
    sources = [c["source_document"] for c in search_data["chunks"]]
    assert "who_htn_test.pdf" in sources

    # 6. Admin deletes document and vectors cleanly
    del_res = await client.delete(f"/api/knowledge/{doc_id}", headers=admin_headers)
    assert del_res.status_code == 200
