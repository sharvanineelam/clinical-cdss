"""ChromaDB vector store manager for Clinical CDSS.

Manages collection storage, indexing of clinical evidence chunks, similarity querying,
document deletion, and collection health checks using ChromaDB.
"""

import logging
import os
from typing import Any, Dict, List, Optional

try:
    from app.config import settings
except ImportError:
    class _SettingsFallback:
        CHROMA_PERSIST_DIR = "./chroma_data"
    settings = _SettingsFallback()

from app.rag.embeddings import EmbeddingManager, get_embedding_manager

logger = logging.getLogger(__name__)

COLLECTION_NAME = "clinical_knowledge"


class VectorStoreManager:
    """Manages vector operations, indexing, and querying in ChromaDB."""

    def __init__(
        self,
        persist_directory: Optional[str] = None,
        embedding_manager: Optional[EmbeddingManager] = None
    ):
        self.persist_directory = persist_directory or getattr(settings, "CHROMA_PERSIST_DIR", "./chroma_data")
        os.makedirs(self.persist_directory, exist_ok=True)

        self.embedding_manager = embedding_manager or get_embedding_manager()
        self.collection_name = COLLECTION_NAME
        self._init_chroma()

    def _init_chroma(self) -> None:
        """Initialize ChromaDB PersistentClient and get or create the collection."""
        try:
            import chromadb
            from chromadb.config import Settings as ChromaSettings

            self.client = chromadb.PersistentClient(
                path=self.persist_directory,
                settings=ChromaSettings(anonymized_telemetry=False, is_persistent=True)
            )

            # Retrieve or create collection using embedding adapter
            embedding_fn = self.embedding_manager.get_embedding_function()
            self.collection = self.client.get_or_create_collection(
                name=self.collection_name,
                embedding_function=embedding_fn,
                metadata={"hnsw:space": "cosine"}
            )
            logger.info(
                f"ChromaDB initialized at '{self.persist_directory}', "
                f"collection '{self.collection_name}' has {self.collection.count()} chunks."
            )
        except Exception as exc:
            logger.error(f"Failed to initialize ChromaDB at '{self.persist_directory}': {exc}")
            raise

    def add_documents(self, chunks: List[Dict[str, Any]], document_id: int) -> int:
        """Add processed chunks to ChromaDB collection with embeddings.

        Args:
            chunks: List of {'text': str, 'metadata': dict}
            document_id: Database ID of the document.

        Returns:
            Number of chunks successfully added.
        """
        if not chunks:
            logger.warning(f"No chunks provided to add for document {document_id}")
            return 0

        ids: List[str] = []
        documents: List[str] = []
        metadatas: List[Dict[str, Any]] = []

        for i, chunk in enumerate(chunks):
            chunk_text = chunk.get("text", "")
            raw_meta = chunk.get("metadata", {})
            chunk_idx = raw_meta.get("chunk_index", i)

            # Chroma chunk ID: doc_{document_id}_chunk_{chunk_idx}
            chunk_id = f"doc_{document_id}_chunk_{chunk_idx}"

            # Sanitize metadata for ChromaDB (values must be str, int, float, bool)
            clean_meta: Dict[str, Any] = {
                "document_id": int(document_id),
                "filename": str(raw_meta.get("filename", "")),
                "chunk_index": int(chunk_idx),
                "page_number": int(raw_meta.get("page_number", 1) or 1),
                "start_char": int(raw_meta.get("start_char", 0) or 0),
                "end_char": int(raw_meta.get("end_char", len(chunk_text)) or len(chunk_text)),
            }

            ids.append(chunk_id)
            documents.append(chunk_text)
            metadatas.append(clean_meta)

        try:
            # Generate explicit embeddings to ensure vector consistency
            embeddings = self.embedding_manager.generate_embeddings(documents)

            self.collection.upsert(
                ids=ids,
                documents=documents,
                embeddings=embeddings,
                metadatas=metadatas
            )
            logger.info(f"Successfully indexed {len(ids)} chunks for document_id={document_id}")
            return len(ids)
        except Exception as exc:
            logger.error(f"Failed to add chunks for document_id={document_id} to ChromaDB: {exc}")
            raise

    def query(self, query_text: str, n_results: int = 5) -> List[Dict[str, Any]]:
        """Query vector store for the most relevant text chunks.

        Args:
            query_text: Search query text.
            n_results: Maximum number of results to return.

        Returns:
            List of dicts: [{'text': str, 'metadata': dict, 'relevance_score': float}]
        """
        if not query_text or not query_text.strip():
            return []

        # If collection is empty, return early
        count = self.collection.count()
        if count == 0:
            return []

        actual_k = min(n_results, count)

        try:
            query_embedding = self.embedding_manager.generate_embeddings([query_text])[0]
            results = self.collection.query(
                query_embeddings=[query_embedding],
                n_results=actual_k,
                include=["documents", "metadatas", "distances"]
            )

            matched_chunks: List[Dict[str, Any]] = []
            docs = results.get("documents", [[]])[0]
            metas = results.get("metadatas", [[]])[0]
            dists = results.get("distances", [[]])[0]

            for doc_text, meta, dist in zip(docs, metas, dists):
                # For cosine distance d in [0, 2], similarity is 1 - (d / 2) or 1 - d
                score = round(max(0.0, min(1.0, 1.0 - (dist / 2.0))), 4)
                matched_chunks.append({
                    "text": doc_text,
                    "metadata": meta,
                    "relevance_score": score
                })

            # Sort descending by relevance score
            matched_chunks.sort(key=lambda x: x["relevance_score"], reverse=True)
            return matched_chunks
        except Exception as exc:
            logger.error(f"Error querying ChromaDB with '{query_text}': {exc}")
            return []

    def delete_document(self, document_id: int) -> int:
        """Remove all chunks associated with a document ID from ChromaDB.

        Args:
            document_id: Database ID of the document to delete.

        Returns:
            Number of chunks removed or status code.
        """
        try:
            # Find chunks for document_id
            existing = self.collection.get(
                where={"document_id": int(document_id)},
                include=["metadatas"]
            )
            count = len(existing.get("ids", []))
            if count > 0:
                self.collection.delete(where={"document_id": int(document_id)})
                logger.info(f"Deleted {count} chunks for document_id={document_id} from ChromaDB.")
            return count
        except Exception as exc:
            logger.error(f"Failed to delete document_id={document_id} from ChromaDB: {exc}")
            raise

    def get_collection_stats() -> Dict[str, Any]:
        """Module helper or class method to return collection statistics."""
        return {}

    def get_collection_stats(self) -> Dict[str, Any]:
        """Return collection count and indexed document summaries.

        Returns:
            dict containing count, document_ids, and document details.
        """
        try:
            total_count = self.collection.count()
            distinct_docs: Dict[int, Dict[str, Any]] = {}

            if total_count > 0:
                # Retrieve up to 2000 chunk metadatas to aggregate unique documents
                peek_data = self.collection.get(
                    limit=min(2000, total_count),
                    include=["metadatas"]
                )
                for meta in peek_data.get("metadatas", []):
                    doc_id = meta.get("document_id")
                    if doc_id is not None:
                        if doc_id not in distinct_docs:
                            distinct_docs[doc_id] = {
                                "document_id": doc_id,
                                "filename": meta.get("filename", ""),
                                "chunk_count": 0
                            }
                        distinct_docs[doc_id]["chunk_count"] += 1

            return {
                "collection_name": self.collection_name,
                "persist_directory": self.persist_directory,
                "total_chunks": total_count,
                "document_count": len(distinct_docs),
                "documents": list(distinct_docs.values())
            }
        except Exception as exc:
            logger.error(f"Failed to get collection stats: {exc}")
            return {
                "collection_name": self.collection_name,
                "total_chunks": 0,
                "document_count": 0,
                "documents": [],
                "error": str(exc)
            }

    def health_check(self) -> bool:
        """Verify ChromaDB is operational."""
        try:
            # Heartbeat check
            if hasattr(self.client, "heartbeat"):
                hb = self.client.heartbeat()
                if hb is not None and hb >= 0:
                    return True
            # Alternative: verify collection can be queried / counted
            _ = self.collection.count()
            return True
        except Exception as exc:
            logger.warning(f"ChromaDB health check failed: {exc}")
            return False


# Singleton instance
_vector_store_manager: Optional[VectorStoreManager] = None


def get_vector_store(force_reload: bool = False) -> VectorStoreManager:
    """Return the global VectorStoreManager singleton instance."""
    global _vector_store_manager
    if _vector_store_manager is None or force_reload:
        _vector_store_manager = VectorStoreManager()
    return _vector_store_manager
