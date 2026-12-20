from datetime import datetime
from typing import Optional, List, Any
from pydantic import BaseModel, ConfigDict, model_validator


class KnowledgeDocumentResponse(BaseModel):
    id: int
    filename: str
    original_filename: str
    file_size: int
    upload_date: datetime
    processed_date: Optional[datetime] = None
    status: str
    chunk_count: int
    uploaded_by: Optional[int] = None
    uploaded_by_name: Optional[str] = None
    title: Optional[str] = None
    category: Optional[str] = None
    source_reference: Optional[str] = None
    description: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)

    @model_validator(mode="before")
    @classmethod
    def populate_uploader_name(cls, v: Any) -> Any:
        if isinstance(v, dict):
            return v
        v_dict = getattr(v, "__dict__", {})
        uploader = v_dict.get("uploader")
        return {
            "id": v.id,
            "filename": v.filename,
            "original_filename": v.original_filename,
            "file_size": v.file_size,
            "upload_date": v.upload_date,
            "processed_date": v.processed_date,
            "status": v.status,
            "chunk_count": v.chunk_count,
            "uploaded_by": v.uploaded_by,
            "uploaded_by_name": uploader.full_name if uploader else None,
            "title": getattr(v, "title", None),
            "category": getattr(v, "category", None),
            "source_reference": getattr(v, "source_reference", None),
            "description": v.description,
        }


class KnowledgeDocumentListResponse(BaseModel):
    total: int
    items: List[KnowledgeDocumentResponse]
