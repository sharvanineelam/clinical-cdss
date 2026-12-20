# Clinical CDSS - Retrieval-Augmented Generation (RAG) Architecture

## 1. RAG Ingestion & Vectorization Flow

The RAG pipeline operates without hallucinations by anchoring every clinical suggestion to retrieved source passages.

```mermaid
flowchart LR
    PDF["Clinical Guideline PDF"] --> Extract["PyMuPDF Text Extractor"]
    Extract --> Cleaner["Text Normalization & Noise Removal"]
    Cleaner --> Chunker["Sliding Window Chunker (500 chars, 50 overlap)"]
    Chunker --> Embedder["BAAI/bge-small-en-v1.5 Embedding Model"]
    Embedder --> Chroma[("ChromaDB Vector Store")]
    
    Query["Doctor Clinical Query"] --> Q_Embed["Vectorize Query"]
    Q_Embed --> Search["Cosine Similarity KNN Search"]
    Chroma --> Search
    Search --> Filter{"Score >= Threshold?"}
    Filter -- Yes --> Context["Ranked Evidence Passages"]
    Filter -- No --> NoEv["Explicit Flag: Insufficient Evidence Found"]
```

---

## 2. Document Processing & Ingestion
- **PDF Extraction:** Handled natively using **PyMuPDF (`fitz`)**, extracting layout-preserved clinical text with page attribution.
- **Chunking Strategy:** `RecursiveCharacterTextSplitter` splitting passages into semantic chunks with metadata preservation (`source`, `page_number`, `chunk_id`, `original_filename`).
- **Embedding Generation:** Uses BAAI's `bge-small-en-v1.5` (or sentence-transformers compatibility layer) outputting 384-dimensional dense vectors.
- **Fallback Embedding:** For lightweight testing when neural weights are offline, a deterministic cryptographic hash vector adapter generates compatible vectors.

---

## 3. Retrieval & Evidence Attribution
- **Vector Index:** ChromaDB persistent collection using Cosine distance metrics.
- **Relevance Thresholding:** Queries below the relevance threshold explicitly yield `"No matching evidence found in current clinical knowledge guidelines"`, preventing fabricated medical claims.
- **Attribution Display:** Retrieved evidence passages display the source document title, page number, and similarity confidence score directly in the Doctor UI.
