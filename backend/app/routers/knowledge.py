import os
import uuid
from datetime import datetime
from typing import List, Optional
import aiofiles
from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File, Form, Query
from sqlalchemy import select, desc, func
from sqlalchemy.orm import selectinload
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.database import get_db
from app.models.user import User
from app.models.knowledge_document import KnowledgeDocument
from app.schemas.knowledge import KnowledgeDocumentResponse
from app.auth.dependencies import require_admin, require_role
from app.utils.validators import validate_file_type, validate_file_size
from app.rag.pipeline import get_rag_pipeline

router = APIRouter(prefix="/api/knowledge", tags=["Knowledge Base"])


@router.post("/upload", response_model=KnowledgeDocumentResponse, status_code=status.HTTP_201_CREATED)
async def upload_knowledge_document(
    file: UploadFile = File(...),
    description: Optional[str] = Form(None),
    title: Optional[str] = Form(None),
    category: Optional[str] = Form(None),
    source_reference: Optional[str] = Form(None),
    auto_index: bool = Form(False),
    current_user: User = Depends(require_role("admin", "doctor")),
    db: AsyncSession = Depends(get_db),
):
    """Upload a clinical guideline or reference document (Doctor and Admin)."""
    allowed_extensions = [".pdf", ".txt", ".md"]
    orig_filename = os.path.basename(file.filename or "doc.pdf")
    if not validate_file_type(orig_filename, allowed_extensions):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Allowed document types: {', '.join(allowed_extensions)}",
        )

    content = await file.read()
    file_size = len(content)
    if file_size == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is empty",
        )
    if not validate_file_size(file_size, settings.MAX_UPLOAD_SIZE):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"File exceeds maximum allowed size of {settings.MAX_UPLOAD_SIZE} bytes",
        )

    # Prevent duplicate uploads with identical filename and size
    dup_stmt = select(KnowledgeDocument).where(
        func.lower(KnowledgeDocument.original_filename) == orig_filename.lower(),
        KnowledgeDocument.file_size == file_size,
    )
    existing_doc = (await db.execute(dup_stmt)).scalar_one_or_none()
    if existing_doc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This clinical document is already uploaded in the knowledge repository.",
        )

    knowledge_dir = os.path.join(settings.UPLOAD_DIR, "knowledge")
    os.makedirs(knowledge_dir, exist_ok=True)

    unique_prefix = uuid.uuid4().hex[:8]
    stored_name = f"{unique_prefix}_{orig_filename}"
    target_path = os.path.join(knowledge_dir, stored_name)

    async with aiofiles.open(target_path, "wb") as f:
        await f.write(content)

    doc = KnowledgeDocument(
        filename=stored_name,
        original_filename=orig_filename,
        file_size=file_size,
        status="uploaded",
        chunk_count=0,
        uploaded_by=current_user.id,
        title=(title or "").strip() or orig_filename,
        category=(category or "").strip() or "General Medicine",
        source_reference=(source_reference or "").strip() or None,
        description=(description or "").strip() or None,
    )
    db.add(doc)
    await db.flush()

    if auto_index:
        try:
            doc.status = "processing"
            await db.flush()
            ingest_res = get_rag_pipeline().ingest_document(
                file_path=target_path,
                document_id=doc.id,
                filename=doc.original_filename,
            )
            if ingest_res.get("status") == "error":
                raise RuntimeError(ingest_res.get("error") or "Vector indexing failed")
            doc.chunk_count = int(ingest_res.get("chunk_count", 0))
            doc.status = "processed"
            doc.processed_date = datetime.now()
            await db.flush()
        except Exception as exc:
            doc.status = "failed"
            await db.flush()
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Document uploaded but indexing failed: {str(exc)}",
            )

    refreshed = (
        await db.execute(
            select(KnowledgeDocument)
            .options(selectinload(KnowledgeDocument.uploader))
            .where(KnowledgeDocument.id == doc.id)
        )
    ).scalar_one()
    return refreshed


@router.get("", response_model=List[KnowledgeDocumentResponse])
@router.get("/", response_model=List[KnowledgeDocumentResponse])
async def list_knowledge_documents(
    current_user: User = Depends(require_role("admin", "doctor")),
    db: AsyncSession = Depends(get_db),
):
    """List knowledge base documents (Admin and Doctor)."""
    stmt = (
        select(KnowledgeDocument)
        .options(selectinload(KnowledgeDocument.uploader))
        .order_by(desc(KnowledgeDocument.upload_date))
    )
    result = await db.execute(stmt)
    return list(result.scalars().all())


@router.get("/search")
async def search_knowledge_base(
    q: str = Query(..., min_length=1, description="Clinical search query"),
    n_results: int = Query(5, ge=1, le=20),
    current_user: User = Depends(require_role("admin", "doctor")),
):
    """Retrieve relevant indexed clinical guideline chunks from ChromaDB."""
    pipeline = get_rag_pipeline()
    retrieval_res = pipeline.retriever.retrieve(query=q, n_results=n_results)
    chunks = [c.to_dict() for c in retrieval_res.chunks]
    sources = list(dict.fromkeys([c.source_document for c in retrieval_res.chunks if c.source_document]))
    return {
        "query": retrieval_res.query,
        "has_results": retrieval_res.has_results,
        "total_results": len(chunks),
        "chunks": chunks,
        "sources": sources,
        "retrieval_timestamp": retrieval_res.retrieval_timestamp,
    }


@router.get("/stats")
async def get_knowledge_stats(
    current_user: User = Depends(require_role("admin", "doctor")),
):
    """Return ChromaDB vector collection statistics."""
    return get_rag_pipeline().vector_store.get_collection_stats()


@router.post("/{doc_id}/process", response_model=KnowledgeDocumentResponse)
async def process_knowledge_document(
    doc_id: int,
    current_user: User = Depends(require_role("admin", "doctor")),
    db: AsyncSession = Depends(get_db),
):
    """Trigger PyMuPDF extraction, chunking, BGE embedding, and ChromaDB indexing."""
    stmt = (
        select(KnowledgeDocument)
        .options(selectinload(KnowledgeDocument.uploader))
        .where(KnowledgeDocument.id == doc_id)
    )
    doc = (await db.execute(stmt)).scalar_one_or_none()
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Knowledge document not found")

    knowledge_dir = os.path.join(settings.UPLOAD_DIR, "knowledge")
    file_path = os.path.join(knowledge_dir, doc.filename)

    if not os.path.exists(file_path):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="File not found on disk")

    try:
        doc.status = "processing"
        await db.flush()

        pipeline = get_rag_pipeline()
        ingest_res = pipeline.ingest_document(
            file_path=file_path,
            document_id=doc.id,
            filename=doc.original_filename,
        )
        if ingest_res.get("status") == "error":
            raise RuntimeError(ingest_res.get("error") or "Vector ingestion failed")

        doc.chunk_count = int(ingest_res.get("chunk_count", 0))
        doc.status = "processed"
        doc.processed_date = datetime.now()
    except Exception as exc:
        doc.status = "failed"
        await db.flush()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to process document: {str(exc)}",
        )

    await db.flush()
    return doc


@router.delete("/{doc_id}")
async def delete_knowledge_document(
    doc_id: int,
    current_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    """Delete a knowledge document and remove its vectors from ChromaDB (Admin only)."""
    stmt = select(KnowledgeDocument).where(KnowledgeDocument.id == doc_id)
    doc = (await db.execute(stmt)).scalar_one_or_none()
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found")

    try:
        get_rag_pipeline().vector_store.delete_document(doc_id)
    except Exception:
        pass

    file_path = os.path.join(settings.UPLOAD_DIR, "knowledge", doc.filename)
    if os.path.exists(file_path):
        try:
            os.remove(file_path)
        except OSError:
            pass

    await db.delete(doc)
    await db.flush()
    return {"message": "Knowledge document deleted successfully", "id": doc_id}
