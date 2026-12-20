"""Complete RAG pipeline for Clinical CDSS.

Integrates document processing, ChromaDB vector indexing, clinical evidence retrieval,
and grounded LLM response generation with strict anti-hallucination instructions.
"""

from dataclasses import dataclass, field
import logging
from typing import Any, Dict, List, Optional

from app.rag.document_processor import DocumentProcessor
from app.rag.embeddings import EmbeddingManager, get_embedding_manager
from app.rag.llm_provider import LLMProvider, get_llm_provider
from app.rag.retriever import ClinicalRetriever, RetrievalResult
from app.rag.vector_store import VectorStoreManager, get_vector_store

logger = logging.getLogger(__name__)

CLINICAL_SYSTEM_PROMPT = """You are an AI Clinical Decision Support Assistant.
Strict Clinical Grounding Guidelines:
1. Base your answer ONLY and STRICTLY on the provided clinical evidence chunks.
2. Explicitly cite source documents and page numbers (e.g. "[Source: filename.pdf, Page: 1]") for each assertion.
3. If the provided evidence does not contain sufficient information to answer the question, state explicitly:
   "The institutional knowledge base does not contain sufficient evidence to answer this inquiry."
4. NEVER fabricate, hallucinate, or extrapolate medical information, drug dosages, or clinical guidelines.
5. You must always conclude with the following mandatory clinical disclaimer:
   "CLINICAL DISCLAIMER: This guidance is generated for clinician decision support only. It is NOT a diagnosis or prescription. All suggestions must be reviewed and verified by a licensed healthcare professional before any clinical action."
"""


@dataclass
class RAGResponse:
    """Standardized response from RAG query pipeline."""
    answer: str
    evidence: List[Dict[str, Any]]
    sources: List[str]
    llm_used: bool
    warnings: List[str] = field(default_factory=list)

    def to_dict(self) -> Dict[str, Any]:
        return {
            "answer": self.answer,
            "evidence": self.evidence,
            "sources": self.sources,
            "llm_used": self.llm_used,
            "warnings": self.warnings
        }


class RAGPipeline:
    """Coordinates document ingestion, vector storage, retrieval, and LLM synthesis."""

    def __init__(
        self,
        document_processor: Optional[DocumentProcessor] = None,
        vector_store: Optional[VectorStoreManager] = None,
        retriever: Optional[ClinicalRetriever] = None,
        llm_provider: Optional[LLMProvider] = None
    ):
        self.processor = document_processor or DocumentProcessor()
        self.vector_store = vector_store or get_vector_store()
        self.retriever = retriever or ClinicalRetriever(vector_store=self.vector_store)
        self.llm_provider = llm_provider or get_llm_provider()

    def ingest_document(self, file_path: str, document_id: int, filename: str) -> Dict[str, Any]:
        """Process document into chunks, compute embeddings, and store in vector database.

        Args:
            file_path: Path to the uploaded document file.
            document_id: Database record ID.
            filename: Original file name.

        Returns:
            Dict containing ingestion status, chunk count, and document ID.
        """
        try:
            chunks = self.processor.process_document(
                file_path=file_path,
                document_id=document_id,
                filename=filename
            )

            if not chunks:
                logger.warning(f"No text extracted or chunked for document {document_id} ({filename})")
                return {
                    "status": "warning",
                    "chunk_count": 0,
                    "document_id": document_id,
                    "filename": filename,
                    "message": "Document contained no extractable text."
                }

            # Add to vector store
            indexed_count = self.vector_store.add_documents(chunks, document_id=document_id)

            return {
                "status": "success",
                "chunk_count": indexed_count,
                "document_id": document_id,
                "filename": filename
            }
        except Exception as exc:
            logger.error(f"Ingestion failed for document {document_id} ({filename}): {exc}")
            return {
                "status": "error",
                "chunk_count": 0,
                "document_id": document_id,
                "filename": filename,
                "error": str(exc)
            }

    def query(self, question: str, n_results: int = 5) -> RAGResponse:
        """Query the knowledge base and synthesize clinical answer.

        If LLM is available, generates a grounded response citing sources.
        If LLM is unavailable, returns structured evidence chunks with fallback warnings.

        Args:
            question: Clinical question or symptom summary.
            n_results: Maximum number of evidence chunks to retrieve.

        Returns:
            RAGResponse object.
        """
        warnings: List[str] = []
        retrieval_res: RetrievalResult = self.retriever.retrieve(question, n_results=n_results)

        evidence_dicts: List[Dict[str, Any]] = [c.to_dict() for c in retrieval_res.chunks]
        sources = list(dict.fromkeys([c.source_document for c in retrieval_res.chunks if c.source_document]))

        # Check LLM availability
        llm_available = self.llm_provider.is_available()

        if not llm_available:
            warnings.append(
                "LLM service is offline or unreachable. Returning retrieved clinical evidence directly without LLM synthesis."
            )
            if not retrieval_res.has_results:
                answer = (
                    "No relevant clinical evidence found in the knowledge base for this query. "
                    "Note: The LLM service is currently offline."
                )
            else:
                formatted_evidence = "\n\n".join(
                    f"[Evidence {i+1} | Source: {c.source_document}, Page: {c.page_number or 1} | Score: {c.relevance_score}]\n{c.text}"
                    for i, c in enumerate(retrieval_res.chunks)
                )
                answer = (
                    f"Retrieved {len(retrieval_res.chunks)} clinical evidence item(s) from knowledge base "
                    f"(LLM synthesis unavailable):\n\n{formatted_evidence}\n\n"
                    "CLINICAL DISCLAIMER: Review all retrieved documents directly before making clinical decisions."
                )

            return RAGResponse(
                answer=answer,
                evidence=evidence_dicts,
                sources=sources,
                llm_used=False,
                warnings=warnings
            )

        # LLM is available - construct grounded prompt
        if not retrieval_res.has_results:
            evidence_context = "No institutional clinical evidence documents were found for this query."
        else:
            evidence_parts = []
            for i, c in enumerate(retrieval_res.chunks):
                evidence_parts.append(
                    f"--- EVIDENCE CHUNK {i+1} ---\n"
                    f"Source: {c.source_document}\n"
                    f"Page: {c.page_number or 'N/A'}\n"
                    f"Content:\n{c.text}\n"
                )
            evidence_context = "\n".join(evidence_parts)

        user_prompt = (
            f"Clinical Query: {question}\n\n"
            f"Institutional Clinical Evidence:\n{evidence_context}\n\n"
            f"Provide a clinical assessment strictly based on the above evidence. "
            f"Cite each source document. If evidence is lacking, state that clearly."
        )

        llm_output = self.llm_provider.generate(
            prompt=user_prompt,
            system_prompt=CLINICAL_SYSTEM_PROMPT
        )

        if isinstance(llm_output, dict) and llm_output.get("fallback_used"):
            warnings.append("LLM service invocation failed; returned fallback response.")
            return RAGResponse(
                answer=llm_output.get("message", "LLM service unavailable."),
                evidence=evidence_dicts,
                sources=sources,
                llm_used=False,
                warnings=warnings
            )

        answer_text = str(llm_output).strip()
        # Ensure mandatory clinical disclaimer is present
        if "CLINICAL DISCLAIMER" not in answer_text:
            answer_text += (
                "\n\nCLINICAL DISCLAIMER: This information is for clinical decision support and preliminary review "
                "by a qualified healthcare professional. It is NOT a definitive diagnosis or treatment plan."
            )

        return RAGResponse(
            answer=answer_text,
            evidence=evidence_dicts,
            sources=sources,
            llm_used=True,
            warnings=warnings
        )

    def remove_document(self, document_id: int) -> int:
        """Remove a document's chunks from the vector store."""
        return self.vector_store.delete_document(document_id=document_id)

    def get_status(self) -> Dict[str, Any]:
        """Return pipeline health and readiness status."""
        chroma_healthy = self.vector_store.health_check()
        llm_status = self.llm_provider.get_status()
        stats = self.vector_store.get_collection_stats()

        return {
            "status": "healthy" if chroma_healthy else "degraded",
            "chroma_operational": chroma_healthy,
            "vector_store_stats": stats,
            "embedding_fallback_active": self.vector_store.embedding_manager.is_fallback,
            "llm": llm_status
        }


# Singleton instance
_rag_pipeline: Optional[RAGPipeline] = None


def get_rag_pipeline(force_reload: bool = False) -> RAGPipeline:
    """Return the global RAGPipeline singleton instance."""
    global _rag_pipeline
    if _rag_pipeline is None or force_reload:
        _rag_pipeline = RAGPipeline()
    return _rag_pipeline
