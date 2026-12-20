from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel, ConfigDict


class ReportResponse(BaseModel):
    id: int
    patient_id: int
    file_name: str
    file_path: str
    file_size: int
    report_type: str
    upload_date: datetime
    extracted_text: Optional[str] = None
    ocr_applied: bool = False
    status: str

    model_config = ConfigDict(from_attributes=True)


class ReportListResponse(BaseModel):
    total: int
    items: List[ReportResponse]
