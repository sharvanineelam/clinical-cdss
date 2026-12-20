from datetime import date, datetime
from typing import Optional, Any
from pydantic import BaseModel, ConfigDict, model_validator


class MedicalHistoryBase(BaseModel):
    condition_name: Optional[str] = None
    condition: Optional[str] = None
    diagnosis_date: Optional[date] = None
    status: str = "active"
    treatment: Optional[str] = None
    notes: Optional[str] = None

    @model_validator(mode="before")
    @classmethod
    def resolve_condition_field(cls, values: Any) -> Any:
        if isinstance(values, dict):
            c_name = values.get("condition_name") or values.get("condition")
            if c_name:
                values["condition_name"] = c_name
                values["condition"] = c_name
        return values


class MedicalHistoryCreate(MedicalHistoryBase):
    patient_id: Optional[int] = None

    @model_validator(mode="after")
    def validate_has_condition(self) -> "MedicalHistoryCreate":
        if not self.condition_name and not self.condition:
            raise ValueError("condition_name or condition is required")
        if not self.condition_name:
            self.condition_name = self.condition
        if not self.condition:
            self.condition = self.condition_name
        return self


class MedicalHistoryUpdate(BaseModel):
    condition_name: Optional[str] = None
    condition: Optional[str] = None
    diagnosis_date: Optional[date] = None
    status: Optional[str] = None
    treatment: Optional[str] = None
    notes: Optional[str] = None


class MedicalHistoryResponse(BaseModel):
    id: int
    patient_id: int
    condition_name: str
    condition: Optional[str] = None
    diagnosis_date: Optional[date] = None
    status: str = "active"
    treatment: Optional[str] = None
    notes: Optional[str] = None
    created_at: datetime
    updated_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)

    @model_validator(mode="before")
    @classmethod
    def populate_condition(cls, v: Any) -> Any:
        if hasattr(v, "condition_name"):
            return {
                "id": v.id,
                "patient_id": v.patient_id,
                "condition_name": v.condition_name,
                "condition": v.condition_name,
                "diagnosis_date": v.diagnosis_date,
                "status": v.status,
                "treatment": v.treatment,
                "notes": v.notes,
                "created_at": v.created_at,
                "updated_at": v.updated_at,
            }
        elif isinstance(v, dict):
            c = v.get("condition_name") or v.get("condition")
            v["condition_name"] = c or ""
            v["condition"] = c
        return v
