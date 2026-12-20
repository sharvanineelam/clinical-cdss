"""Unit and integration tests for Clinical CDSS RAG pipeline."""

import os
import pytest
from unittest.mock import patch, MagicMock

try:
    import pymupdf as fitz
except ImportError:
    try:
        import fitz
    except ImportError:
        fitz = None

from app.rag.document_processor import DocumentProcessor
from app.rag.embeddings import EmbeddingManager, HashEmbeddingFallback
from app.rag.vector_store import VectorStoreManager
from app.rag.retriever import ClinicalRetriever, RetrievalResult
from app.rag.llm_provider import LLMProvider
from app.rag.pipeline import RAGPipeline, RAGResponse


def create_sample_pdf(file_path: str) -> str:
    """Helper to generate a real 2-page PDF document for testing."""
    if fitz is None:
        raise RuntimeError("PyMuPDF (fitz) is required to generate test PDF.")

    doc = fitz.open()
    # Page 1
    page1 = doc.new_page(width=595, height=842)
    page1.insert_text(
        fitz.Point(50, 72),
        "Clinical Practice Guidelines for Type 2 Diabetes Mellitus.\n"
        "Metformin is the initial pharmacological agent of choice for the treatment of type 2 diabetes.\n"
        "Lifestyle modifications should be initiated concurrently.",
        fontsize=11
    )
    # Page 2
    page2 = doc.new_page(width=595, height=842)
    page2.insert_text(
        fitz.Point(50, 72),
        "Cardiovascular and Renal Complications in Diabetes.\n"
        "In patients with established cardiovascular disease or chronic kidney disease,\n"
        "SGLT2 inhibitors or GLP-1 receptor agonists are strongly recommended.",
        fontsize=11
    )
    doc.save(file_path)
    doc.close()
    return file_path


class TestDocumentProcessor:
    """Tests for document parsing, cleaning, and chunking."""

    def test_pdf_text_extraction(self, tmp_path):
        pdf_path = str(tmp_path / "test_guideline.pdf")
        create_sample_pdf(pdf_path)

        processor = DocumentProcessor(ocr_enabled=False)
        extracted = processor.extract_text_from_pdf(pdf_path)

        assert "Type 2 Diabetes Mellitus" in extracted
        assert "Metformin is the initial" in extracted
        assert "SGLT2 inhibitors" in extracted

    def test_text_cleaning(self):
        processor = DocumentProcessor()
        dirty_text = "Clinical   Note:\tPatient \r\n\r\n\r\n\r\npresents with  cough.\x00"
        cleaned = processor.clean_text(dirty_text)

        assert "\x00" not in cleaned
        assert "   " not in cleaned
        assert "\r" not in cleaned
        assert cleaned.startswith("Clinical Note: Patient")
        assert "presents with cough." in cleaned

    def test_chunking_metadata(self):
        processor = DocumentProcessor()
        text = (
            "Patient is a 55-year-old male with hypertension and elevated HbA1c. "
            "Reported symptoms include polyuria, polydipsia, and fatigue over the past 3 weeks. "
            "Physical examination shows normal vitals except blood pressure 142/88 mmHg. "
            "Laboratory work confirms fasting blood glucose of 180 mg/dL and HbA1c of 8.2 percent."
        )

        chunks = processor.chunk_text(text, chunk_size=120, overlap=20)
        assert len(chunks) >= 2

        for i, chunk in enumerate(chunks):
            assert "text" in chunk
            assert len(chunk["text"]) > 0
            meta = chunk["metadata"]
            assert meta["chunk_index"] == i
            assert "start_char" in meta
            assert "end_char" in meta
            assert meta["start_char"] < meta["end_char"]

    def test_process_document_pipeline(self, tmp_path):
        pdf_path = str(tmp_path / "clinical_doc.pdf")
        create_sample_pdf(pdf_path)

        processor = DocumentProcessor(ocr_enabled=False)
        chunks = processor.process_document(
            file_path=pdf_path,
            document_id=101,
            filename="clinical_doc.pdf"
        )

        assert len(chunks) >= 2
        for chunk in chunks:
            meta = chunk["metadata"]
            assert meta["document_id"] == 101
            assert meta["filename"] == "clinical_doc.pdf"
            assert meta["page_number"] in (1, 2)
            assert "start_char" in meta
            assert "end_char" in meta


class TestEmbeddingManager:
    """Tests for embedding generation and fallback mechanism."""

    def test_hash_fallback_deterministic(self):
        fallback = HashEmbeddingFallback(dimension=384)
        v1 = fallback.embed_text("Metformin 500mg daily")
        v2 = fallback.embed_text("Metformin 500mg daily")
        v3 = fallback.embed_text("Acute appendicitis surgery")

        assert len(v1) == 384
        assert v1 == v2  # Deterministic
        assert v1 != v3  # Distinct texts yield distinct embeddings

    def test_embedding_manager_fallback_mode(self):
        manager = EmbeddingManager(force_fallback=True)
        assert manager.is_fallback is True

        embeddings = manager.generate_embeddings(["Diabetes diagnosis", "Hypertension treatment"])
        assert len(embeddings) == 2
        assert len(embeddings[0]) == 384
        assert len(embeddings[1]) == 384

    def test_langchain_adapter_protocol(self):
        manager = EmbeddingManager(force_fallback=True)
        adapter = manager.get_embedding_function()

        docs_emb = adapter.embed_documents(["doc1", "doc2"])
        query_emb = adapter.embed_query("query text")
        native_call = adapter(["doc1", "doc2"])

        assert len(docs_emb) == 2
        assert len(query_emb) == 384
        assert len(native_call) == 2


class TestVectorStoreAndRetriever:
    """Tests for ChromaDB operations and ClinicalRetriever."""

    def test_vector_store_add_query_delete(self, tmp_path):
        chroma_dir = str(tmp_path / "chroma_test_store")
        embedding_mgr = EmbeddingManager(force_fallback=True)
        vs = VectorStoreManager(persist_directory=chroma_dir, embedding_manager=embedding_mgr)

        assert vs.health_check() is True

        sample_chunks = [
            {
                "text": "Metformin is recommended as the initial pharmacologic therapy for type 2 diabetes.",
                "metadata": {"document_id": 1, "filename": "diabetes_guidelines.pdf", "chunk_index": 0, "page_number": 1}
            },
            {
                "text": "ACE inhibitors or ARBs are first-line agents for hypertension in diabetic kidney disease.",
                "metadata": {"document_id": 1, "filename": "diabetes_guidelines.pdf", "chunk_index": 1, "page_number": 2}
            }
        ]

        # Add documents
        count_added = vs.add_documents(sample_chunks, document_id=1)
        assert count_added == 2

        # Query
        query_results = vs.query("What is initial therapy for diabetes?", n_results=2)
        assert len(query_results) > 0
        top = query_results[0]
        assert "text" in top
        assert "metadata" in top
        assert "relevance_score" in top
        assert top["metadata"]["document_id"] == 1

        # Check stats
        stats = vs.get_collection_stats()
        assert stats["total_chunks"] >= 2

        # Delete document
        deleted = vs.delete_document(document_id=1)
        assert deleted == 2

        # Verify deletion
        empty_results = vs.query("diabetes therapy", n_results=5)
        assert len(empty_results) == 0

    def test_retriever_empty_knowledge_base(self, tmp_path):
        chroma_dir = str(tmp_path / "chroma_empty")
        embedding_mgr = EmbeddingManager(force_fallback=True)
        vs = VectorStoreManager(persist_directory=chroma_dir, embedding_manager=embedding_mgr)
        retriever = ClinicalRetriever(vector_store=vs)

        result: RetrievalResult = retriever.retrieve("Unmatched medical query")
        assert result.has_results is False
        assert len(result.chunks) == 0
        assert result.query == "Unmatched medical query"


class TestRAGPipeline:
    """Tests for end-to-end RAG pipeline with offline LLM fallback."""

    def test_rag_pipeline_llm_unavailable_fallback(self, tmp_path):
        chroma_dir = str(tmp_path / "chroma_pipeline")
        embedding_mgr = EmbeddingManager(force_fallback=True)
        vs = VectorStoreManager(persist_directory=chroma_dir, embedding_manager=embedding_mgr)

        # Ingest a chunk
        sample_chunks = [
            {
                "text": "Asthma exacerbations should be managed with short-acting beta agonists (albuterol) and systemic corticosteroids.",
                "metadata": {"document_id": 42, "filename": "asthma_guidelines.pdf", "chunk_index": 0, "page_number": 5}
            }
        ]
        vs.add_documents(sample_chunks, document_id=42)

        # Force LLM unavailable
        llm = LLMProvider(provider="ollama", base_url="http://invalid-host:99999")
        pipeline = RAGPipeline(
            vector_store=vs,
            llm_provider=llm
        )

        response: RAGResponse = pipeline.query("How to manage asthma exacerbation?")

        assert response.llm_used is False
        assert len(response.warnings) > 0
        assert any("offline" in w.lower() or "unavailable" in w.lower() for w in response.warnings)
        assert len(response.evidence) > 0
        assert "asthma_guidelines.pdf" in response.sources
        assert "CLINICAL DISCLAIMER" in response.answer

    def test_rag_pipeline_empty_retrieval(self, tmp_path):
        chroma_dir = str(tmp_path / "chroma_empty_pipe")
        embedding_mgr = EmbeddingManager(force_fallback=True)
        vs = VectorStoreManager(persist_directory=chroma_dir, embedding_manager=embedding_mgr)

        llm = LLMProvider(provider="ollama", base_url="http://invalid-host:99999")
        pipeline = RAGPipeline(vector_store=vs, llm_provider=llm)

        response: RAGResponse = pipeline.query("Nonexistent query")
        assert response.llm_used is False
        assert len(response.evidence) == 0
        assert len(response.sources) == 0
        assert "No relevant clinical evidence found" in response.answer
