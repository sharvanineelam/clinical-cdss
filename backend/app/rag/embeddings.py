"""Embedding manager for Clinical CDSS RAG pipeline.

Supports local BAAI/bge-small-en-v1.5 embeddings via sentence-transformers,
with robust deterministic hash-based embedding fallback when offline or unavailable.
"""

import hashlib
import logging
import math
import re
from typing import Any, List, Optional, Union

try:
    from app.config import settings
except ImportError:
    class _SettingsFallback:
        EMBEDDING_MODEL = "BAAI/bge-small-en-v1.5"
    settings = _SettingsFallback()

logger = logging.getLogger(__name__)

# Default embedding dimension matching BAAI/bge-small-en-v1.5
DEFAULT_EMBEDDING_DIM = 384


class HashEmbeddingFallback:
    """Deterministic hash-based dense embedding fallback.

    Uses token feature hashing with sign projection and L2 normalization to project
    any input text into a dense 384-dimensional vector space. Overlapping tokens
    yield positive cosine similarity.
    """

    def __init__(self, dimension: int = DEFAULT_EMBEDDING_DIM):
        self.dimension = dimension

    def _tokenize(self, text: str) -> List[str]:
        cleaned = re.sub(r"[^\w\s]", " ", text.lower())
        tokens = [t for t in cleaned.split() if t]
        # Include bigrams to capture clinical phrase context
        ngrams = list(tokens)
        for i in range(len(tokens) - 1):
            ngrams.append(f"{tokens[i]}_{tokens[i+1]}")
        return ngrams

    def embed_text(self, text: str) -> List[float]:
        if not text or not text.strip():
            return [0.0] * self.dimension

        vec = [0.0] * self.dimension
        tokens = self._tokenize(text)
        if not tokens:
            return [0.0] * self.dimension

        for token in tokens:
            # Deterministic hash for dimension index
            h_raw = hashlib.sha256(token.encode("utf-8")).digest()
            idx = int.from_bytes(h_raw[:4], byteorder="little") % self.dimension
            # Sign bit for random projection
            sign = 1.0 if (h_raw[4] % 2 == 0) else -1.0
            vec[idx] += sign

        # L2 normalize
        norm = math.sqrt(sum(v * v for v in vec))
        if norm > 0.0:
            vec = [round(v / norm, 6) for v in vec]
        return vec


class ChromaEmbeddingAdapter:
    """Dual-compatible embedding function for both ChromaDB and LangChain."""

    def __init__(self, manager: "EmbeddingManager"):
        self.manager = manager

    def __call__(self, input: Any) -> List[List[float]]:
        """ChromaDB native embedding function protocol."""
        if isinstance(input, str):
            input = [input]
        return self.manager.generate_embeddings(list(input))

    def embed_documents(self, texts: List[str]) -> List[List[float]]:
        """LangChain Embeddings protocol for document lists."""
        return self.manager.generate_embeddings(texts)

    def embed_query(self, text: str) -> List[float]:
        """LangChain Embeddings protocol for query text."""
        result = self.manager.generate_embeddings([text])
        return result[0] if result else [0.0] * self.manager.embedding_dim

    # ChromaDB 0.4+ embedding function naming
    def name(self) -> str:
        return f"cdss_embedding_{self.manager.model_name}"


class EmbeddingManager:
    """Manages text embedding generation with model caching and fallback support."""

    def __init__(
        self,
        model_name: Optional[str] = None,
        embedding_dim: int = DEFAULT_EMBEDDING_DIM,
        force_fallback: bool = False
    ):
        self.model_name = model_name or getattr(settings, "EMBEDDING_MODEL", "BAAI/bge-small-en-v1.5")
        self.embedding_dim = embedding_dim
        self.model = None
        self.fallback_active = False
        self._fallback = HashEmbeddingFallback(dimension=self.embedding_dim)

        if force_fallback:
            logger.info("EmbeddingManager: force_fallback=True requested. Using hash fallback.")
            self.fallback_active = True
        else:
            self._load_model()

    def _load_model(self) -> None:
        """Attempt to load sentence-transformers model; activate fallback on failure."""
        try:
            from sentence_transformers import SentenceTransformer
            logger.info(f"Loading embedding model: {self.model_name}")
            # Try loading model locally or from cache
            self.model = SentenceTransformer(self.model_name)
            # Determine actual embedding dimension from model
            test_emb = self.model.encode(["test"], normalize_embeddings=True)
            self.embedding_dim = len(test_emb[0])
            self.fallback_active = False
            logger.info(f"Successfully loaded embedding model {self.model_name} (dim: {self.embedding_dim})")
        except Exception as exc:
            logger.warning(
                f"Could not load sentence-transformers model '{self.model_name}': {exc}. "
                f"Falling back to deterministic hash-based embeddings."
            )
            self.model = None
            self.fallback_active = True

    def generate_embeddings(self, texts: Union[str, List[str]]) -> List[List[float]]:
        """Generate normalized vector embeddings for a list of texts.

        Args:
            texts: Single text string or list of text strings.

        Returns:
            List of float embedding vectors.
        """
        if isinstance(texts, str):
            texts = [texts]

        if not texts:
            return []

        if not self.fallback_active and self.model is not None:
            try:
                embeddings = self.model.encode(texts, normalize_embeddings=True)
                return [emb.tolist() if hasattr(emb, "tolist") else list(emb) for emb in embeddings]
            except Exception as exc:
                logger.warning(f"Error during model encoding: {exc}. Using fallback for this batch.")

        # Fallback path
        return [self._fallback.embed_text(t) for t in texts]

    def get_embedding_function(self) -> ChromaEmbeddingAdapter:
        """Return a dual LangChain and ChromaDB compatible embedding function."""
        return ChromaEmbeddingAdapter(self)

    @property
    def is_fallback(self) -> bool:
        """Return True if the hash fallback is actively being used."""
        return self.fallback_active


# Singleton pattern
_embedding_manager: Optional[EmbeddingManager] = None


def get_embedding_manager(force_reload: bool = False) -> EmbeddingManager:
    """Return the global EmbeddingManager singleton instance."""
    global _embedding_manager
    if _embedding_manager is None or force_reload:
        _embedding_manager = EmbeddingManager()
    return _embedding_manager
