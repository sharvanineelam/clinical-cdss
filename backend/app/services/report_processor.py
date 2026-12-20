import os
import logging
from typing import Optional
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

import fitz  # PyMuPDF
from app.config import settings
from app.models.report import MedicalReport

logger = logging.getLogger(__name__)


def extract_text_from_pdf(file_path: str) -> str:
    """Extract embedded text from a PDF file using PyMuPDF."""
    if not os.path.exists(file_path):
        raise FileNotFoundError(f"File not found: {file_path}")

    extracted_chunks = []
    with fitz.open(file_path) as doc:
        for page_num in range(len(doc)):
            page = doc.load_page(page_num)
            page_text = page.get_text()
            if page_text and page_text.strip():
                extracted_chunks.append(page_text.strip())

    return "\n\n".join(extracted_chunks)


def extract_text_with_ocr(file_path: str) -> str:
    """Extract text from scanned PDF pages using OCR via pytesseract if enabled."""
    if not settings.OCR_ENABLED:
        return ""

    if not os.path.exists(file_path):
        raise FileNotFoundError(f"File not found: {file_path}")

    try:
        import pytesseract
        from PIL import Image
        import io

        extracted_chunks = []
        with fitz.open(file_path) as doc:
            for page_num in range(len(doc)):
                page = doc.load_page(page_num)
                pix = page.get_pixmap()
                img = Image.open(io.BytesIO(pix.tobytes("png")))
                text = pytesseract.image_to_string(img)
                if text and text.strip():
                    extracted_chunks.append(text.strip())

        return "\n\n".join(extracted_chunks)
    except Exception as exc:
        logger.warning("OCR processing failed or pytesseract unavailable: %s", exc)
        return ""


async def process_report(db: AsyncSession, report_id: int) -> Optional[MedicalReport]:
    """Process a medical report: extract text, optionally apply OCR, update DB status."""
    stmt = select(MedicalReport).where(MedicalReport.id == report_id)
    result = await db.execute(stmt)
    report = result.scalar_one_or_none()

    if not report:
        return None

    try:
        report.status = "processing"
        await db.flush()

        text = ""
        ocr_used = False

        if os.path.exists(report.file_path):
            # 1. Attempt digital text extraction
            text = extract_text_from_pdf(report.file_path)

            # 2. If no digital text and OCR is enabled, attempt OCR
            if not text.strip() and settings.OCR_ENABLED:
                ocr_text = extract_text_with_ocr(report.file_path)
                if ocr_text.strip():
                    text = ocr_text
                    ocr_used = True

        report.extracted_text = text if text.strip() else "No readable text extracted."
        report.ocr_applied = ocr_used
        report.status = "processed"
    except Exception as exc:
        logger.error("Failed to process report %s: %s", report_id, exc)
        report.status = "failed"
        report.extracted_text = f"Processing error: {str(exc)}"

    await db.flush()
    return report
