"""Clinical knowledge retriever for CDSS RAG pipeline.

Queries the ChromaDB vector store and encapsulates retrieved clinical evidence
into structured, verifiable chunks with source attribution.
"""

from dataclasses import dataclass, field
from datetime import datetime, timezone
import logging
from typing import Any, Dict, List, Optional

from app.rag.vector_store import VectorStoreManager, get_vector_store

logger = logging.getLogger(__name__)


@dataclass
class RetrievedChunk:
    """Represents a single retrieved evidence chunk with source attribution."""
    text: str
    source_document: str
    chunk_index: int
    relevance_score: float
    page_number: Optional[int] = None

    def to_dict(self) -> Dict[str, Any]:
        return {
            "text": self.text,
            "source_document": self.source_document,
            "page_number": self.page_number,
            "chunk_index": self.chunk_index,
            "relevance_score": self.relevance_score,
        }


@dataclass
class RetrievalResult:
    """Encapsulates the complete result of a clinical evidence retrieval query."""
    chunks: List[RetrievedChunk]
    query: str
    has_results: bool
    retrieval_timestamp: str = field(
        default_factory=lambda: datetime.now(timezone.utc).isoformat()
    )

    def to_dict(self) -> Dict[str, Any]:
        return {
            "query": self.query,
            "has_results": self.has_results,
            "retrieval_timestamp": self.retrieval_timestamp,
            "chunks": [c.to_dict() for c in self.chunks],
        }


class ClinicalRetriever:
    """Retrieves verified clinical evidence chunks from the vector store."""

    def __init__(self, vector_store: Optional[VectorStoreManager] = None):
        self.vector_store = vector_store or get_vector_store()

    def retrieve(self, query: str, n_results: int = 5) -> RetrievalResult:
        """Query the vector store and return structured evidence chunks.

        NEVER fabricates sources or evidence. If no relevant chunks are found,
        returns an empty result with has_results=False.

        Args:
            query: Clinical query or symptom description.
            n_results: Maximum number of chunks to return.

        Returns:
            RetrievalResult containing verified chunks and source attribution.
        """
        cleaned_query = (query or "").strip()
        timestamp = datetime.now(timezone.utc).isoformat()

        if not cleaned_query:
            return RetrievalResult(
                chunks=[],
                query="",
                has_results=False,
                retrieval_timestamp=timestamp
            )

        try:
            raw_results = self.vector_store.query(query_text=cleaned_query, n_results=n_results)
        except Exception as exc:
            logger.error(f"Error during retrieval for query '{cleaned_query}': {exc}")
            raw_results = []

        retrieved_chunks: List[RetrievedChunk] = []

        for item in raw_results:
            text = item.get("text", "")
            meta = item.get("metadata", {})
            score = item.get("relevance_score", 0.0)

            # Ensure text is not empty
            if not text or not text.strip():
                continue

            source_doc = meta.get("filename") or f"Document #{meta.get('document_id', 'Unknown')}"
            page_no = meta.get("page_number")
            chunk_idx = meta.get("chunk_index", 0)

            retrieved_chunks.append(RetrievedChunk(
                text=text.strip(),
                source_document=str(source_doc),
                page_number=int(page_no) if page_no is not None else None,
                chunk_index=int(chunk_idx),
                relevance_score=float(score)
            ))

        has_results = len(retrieved_chunks) > 0

        return RetrievalResult(
            chunks=retrieved_chunks,
            query=cleaned_query,
            has_results=has_results,
            retrieval_timestamp=timestamp
        )
