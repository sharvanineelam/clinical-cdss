"""Document processing pipeline for Clinical CDSS.

Extracts text from PDF documents using PyMuPDF (with OCR fallback via pytesseract),
cleans clinical texts, and chunks text into indexed segments with rich metadata.
"""

import io
import logging
import os
import re
import unicodedata
from typing import Any, Dict, List, Optional

try:
    from app.config import settings
except ImportError:
    class _SettingsFallback:
        OCR_ENABLED = False
    settings = _SettingsFallback()

logger = logging.getLogger(__name__)


class DocumentProcessor:
    """Processes clinical documents into normalized, indexed text chunks."""

    def __init__(self, ocr_enabled: Optional[bool] = None):
        self.ocr_enabled = ocr_enabled if ocr_enabled is not None else getattr(settings, "OCR_ENABLED", False)

    def extract_text_from_pdf(self, file_path: str) -> str:
        """Extract text from a PDF file using PyMuPDF (fitz).

        Args:
            file_path: Path to the PDF file.

        Returns:
            Extracted text string.
        """
        if not os.path.exists(file_path):
            raise FileNotFoundError(f"PDF file not found: {file_path}")

        try:
            import pymupdf as fitz
        except ImportError:
            import fitz

        extracted_text_parts: List[str] = []
        try:
            doc = fitz.open(file_path)
            for page_num in range(len(doc)):
                page = doc[page_num]
                page_text = page.get_text() or ""
                if page_text.strip():
                    extracted_text_parts.append(page_text)
            doc.close()
        except Exception as exc:
            logger.error(f"Error extracting text from PDF {file_path}: {exc}")
            raise

        combined_text = "\n\n".join(extracted_text_parts).strip()

        # If native PDF extraction produced no text and OCR is enabled, attempt OCR
        if not combined_text and self.ocr_enabled:
            logger.info(f"Native text extraction empty for {file_path}; attempting OCR fallback.")
            return self.extract_text_with_ocr(file_path)

        return combined_text

    def extract_pages_with_metadata(self, file_path: str) -> List[Dict[str, Any]]:
        """Extract page-by-page text from a PDF with page number metadata.

        Returns:
            List of dicts: [{'page_number': int, 'text': str}]
        """
        if not os.path.exists(file_path):
            raise FileNotFoundError(f"File not found: {file_path}")

        try:
            import pymupdf as fitz
        except ImportError:
            import fitz

        pages_data: List[Dict[str, Any]] = []
        try:
            doc = fitz.open(file_path)
            for page_idx in range(len(doc)):
                page = doc[page_idx]
                page_num = page_idx + 1
                text = page.get_text() or ""
                if not text.strip() and self.ocr_enabled:
                    # OCR fallback for blank/scanned page
                    text = self._ocr_single_page(page)
                pages_data.append({
                    "page_number": page_num,
                    "text": text.strip()
                })
            doc.close()
        except Exception as exc:
            logger.error(f"Error reading pages from PDF {file_path}: {exc}")
            raise

        return pages_data

    def _ocr_single_page(self, page: Any) -> str:
        """Run OCR on a single PyMuPDF page object using pytesseract."""
        try:
            from PIL import Image
            import pytesseract
            pix = page.get_pixmap(dpi=200)
            img = Image.open(io.BytesIO(pix.tobytes("png")))
            return pytesseract.image_to_string(img)
        except Exception as exc:
            logger.warning(f"OCR failed for page: {exc}")
            return ""

    def extract_text_with_ocr(self, file_path: str) -> str:
        """Extract text from a scanned PDF file using pytesseract.

        Args:
            file_path: Path to the PDF file.

        Returns:
            OCR extracted text string.
        """
        if not os.path.exists(file_path):
            raise FileNotFoundError(f"PDF file not found for OCR: {file_path}")

        try:
            import pymupdf as fitz
        except ImportError:
            import fitz

        extracted_parts: List[str] = []
        try:
            doc = fitz.open(file_path)
            for page in doc:
                ocr_text = self._ocr_single_page(page)
                if ocr_text.strip():
                    extracted_parts.append(ocr_text.strip())
            doc.close()
        except Exception as exc:
            logger.warning(f"OCR extraction encountered an error on {file_path}: {exc}")
            return ""

        return "\n\n".join(extracted_parts).strip()

    def clean_text(self, text: str) -> str:
        """Clean and normalize clinical text.

        Removes excessive whitespace, control characters, and normalizes Unicode.

        Args:
            text: Raw input text.

        Returns:
            Cleaned and normalized text.
        """
        if not text:
            return ""

        # Normalize Unicode characters (e.g. NFKC)
        normalized = unicodedata.normalize("NFKC", text)

        # Replace null bytes and non-printable control characters (except newline, carriage return, tab)
        normalized = re.sub(r"[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]", " ", normalized)

        # Normalize line endings to \n
        normalized = normalized.replace("\r\n", "\n").replace("\r", "\n")

        # Collapse horizontal whitespace (spaces, tabs) into single space
        normalized = re.sub(r"[ \t]+", " ", normalized)

        # Collapse 3 or more consecutive newlines into double newlines
        normalized = re.sub(r"\n{3,}", "\n\n", normalized)

        # Strip whitespace from each line
        lines = [line.strip() for line in normalized.split("\n")]
        cleaned = "\n".join(lines).strip()

        return cleaned

    def chunk_text(self, text: str, chunk_size: int = 500, overlap: int = 50) -> List[Dict[str, Any]]:
        """Split text into chunks with character offsets and chunk indices.

        Args:
            text: Input text to chunk.
            chunk_size: Maximum characters per chunk (default 500).
            overlap: Overlap in characters between adjacent chunks (default 50).

        Returns:
            List of dicts: [{'text': str, 'metadata': {'chunk_index': int, 'start_char': int, 'end_char': int}}]
        """
        if not text or not text.strip():
            return []

        cleaned = self.clean_text(text)
        if not cleaned:
            return []

        if chunk_size <= 0:
            chunk_size = 500
        if overlap < 0 or overlap >= chunk_size:
            overlap = min(50, chunk_size // 4)

        chunks: List[Dict[str, Any]] = []
        step = chunk_size - overlap
        start = 0
        chunk_index = 0
        text_len = len(cleaned)

        while start < text_len:
            end = min(start + chunk_size, text_len)

            # If not at the end of the text, try to find a natural break near the end
            if end < text_len:
                # Look for sentence boundary or whitespace within the last 60 characters
                window_start = max(start + step, end - 60)
                sub = cleaned[window_start:end]
                # Try finding period + space, question mark, or newline
                match = re.search(r"([.!?\n]\s+)", sub)
                if match:
                    # Adjust end to boundary
                    end = window_start + match.end()
                else:
                    # Fallback: look for any space
                    last_space = sub.rfind(" ")
                    if last_space != -1:
                        end = window_start + last_space + 1

            chunk_content = cleaned[start:end].strip()
            if chunk_content:
                chunks.append({
                    "text": chunk_content,
                    "metadata": {
                        "chunk_index": chunk_index,
                        "start_char": start,
                        "end_char": end,
                    }
                })
                chunk_index += 1

            # Advance start
            if end >= text_len:
                break
            # Step forward
            new_start = end - overlap
            if new_start <= start:
                new_start = start + max(1, step)
            start = new_start

        return chunks

    def process_document(self, file_path: str, document_id: int, filename: str) -> List[Dict[str, Any]]:
        """Run full document ingestion pipeline: extract, clean, and chunk.

        Args:
            file_path: Local path to document file (PDF or text).
            document_id: Database ID of the document.
            filename: Original filename.

        Returns:
            List of dicts: [{'text': chunk_text, 'metadata': {...}}]
            Each metadata includes document_id, filename, chunk_index, page_number, start_char, end_char.
        """
        if not os.path.exists(file_path):
            raise FileNotFoundError(f"Document file does not exist: {file_path}")

        ext = os.path.splitext(filename or file_path)[1].lower()
        all_chunks: List[Dict[str, Any]] = []

        if ext == ".pdf":
            # Extract per page to preserve page_number in chunk metadata
            pages_data = self.extract_pages_with_metadata(file_path)
            global_chunk_idx = 0
            for page_info in pages_data:
                page_num = page_info["page_number"]
                page_text = page_info["text"]
                cleaned = self.clean_text(page_text)
                if not cleaned:
                    continue

                page_chunks = self.chunk_text(cleaned, chunk_size=500, overlap=50)
                for c in page_chunks:
                    chunk_meta = {
                        "document_id": document_id,
                        "filename": filename,
                        "chunk_index": global_chunk_idx,
                        "page_number": page_num,
                        "start_char": c["metadata"]["start_char"],
                        "end_char": c["metadata"]["end_char"],
                    }
                    all_chunks.append({
                        "text": c["text"],
                        "metadata": chunk_meta
                    })
                    global_chunk_idx += 1

            # If no text was found across pages, try extract_text_from_pdf as whole
            if not all_chunks:
                raw_text = self.extract_text_from_pdf(file_path)
                cleaned = self.clean_text(raw_text)
                if cleaned:
                    raw_chunks = self.chunk_text(cleaned, chunk_size=500, overlap=50)
                    for i, c in enumerate(raw_chunks):
                        all_chunks.append({
                            "text": c["text"],
                            "metadata": {
                                "document_id": document_id,
                                "filename": filename,
                                "chunk_index": i,
                                "page_number": 1,
                                "start_char": c["metadata"]["start_char"],
                                "end_char": c["metadata"]["end_char"],
                            }
                        })
        else:
            # Plain text or markdown file
            with open(file_path, "r", encoding="utf-8", errors="replace") as f:
                raw_text = f.read()

            cleaned = self.clean_text(raw_text)
            if cleaned:
                raw_chunks = self.chunk_text(cleaned, chunk_size=500, overlap=50)
                for i, c in enumerate(raw_chunks):
                    all_chunks.append({
                        "text": c["text"],
                        "metadata": {
                            "document_id": document_id,
                            "filename": filename,
                            "chunk_index": i,
                            "page_number": 1,
                            "start_char": c["metadata"]["start_char"],
                            "end_char": c["metadata"]["end_char"],
                        }
                    })

        return all_chunks
