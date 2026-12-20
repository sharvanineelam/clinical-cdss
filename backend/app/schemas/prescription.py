import json
from datetime import datetime
from typing import Optional, List, Union, Any
from pydantic import BaseModel, ConfigDict, field_validator


class MedicationItem(BaseModel):
    name: str
    dosage: str
    frequency: str
    duration: str


class PrescriptionCreate(BaseModel):
    patient_id: int
    medications: List[MedicationItem]
    diagnosis: str
    notes: Optional[str] = None
    consultation_id: Optional[int] = None


class PrescriptionUpdate(BaseModel):
    medications: Optional[List[MedicationItem]] = None
    diagnosis: Optional[str] = None
    notes: Optional[str] = None
    is_active: Optional[bool] = None


class PrescriptionResponse(BaseModel):
    id: int
    patient_id: int
    doctor_id: int
    consultation_id: Optional[int] = None
    medications: List[MedicationItem]
    diagnosis: str
    notes: Optional[str] = None
    created_at: datetime
    is_active: bool

    model_config = ConfigDict(from_attributes=True)

    @field_validator("medications", mode="before")
    @classmethod
    def parse_medications(cls, v: Any) -> Any:
        if isinstance(v, str):
            try:
                return json.loads(v)
            except Exception:
                return []
        return v
