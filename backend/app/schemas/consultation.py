import json
from datetime import datetime
from typing import Optional, List, Any, Union, Dict
from pydantic import BaseModel, ConfigDict, field_validator


class ConsultationBase(BaseModel):
    symptoms: str


class ConsultationCreate(ConsultationBase):
    patient_id: Optional[int] = None
    doctor_id: Optional[int] = None
    severity: Optional[str] = "moderate"
    duration: Optional[str] = None


class ConsultationUpdate(BaseModel):
    clinical_notes: Optional[str] = None
    status: Optional[str] = None
    ai_recommendation: Optional[str] = None


class ConsultationResponse(BaseModel):
    id: int
    patient_id: int
    doctor_id: Optional[int] = None
    symptoms: str
    clinical_notes: Optional[str] = None
    ai_recommendation: Optional[str] = None
    ai_evidence: Optional[Union[List[Any], Dict[str, Any], str]] = None
    agent_workflow_status: Optional[Union[Dict[str, Any], List[Any], str]] = None
    analysis: Optional[Dict[str, Any]] = None
    cdss_result: Optional[Dict[str, Any]] = None
    created_at: datetime
    updated_at: Optional[datetime] = None
    status: str

    model_config = ConfigDict(from_attributes=True)

    @field_validator("ai_evidence", mode="before")
    @classmethod
    def parse_ai_evidence(cls, v: Any) -> Any:
        if isinstance(v, str):
            try:
                return json.loads(v)
            except Exception:
                return v
        return v

    @field_validator("agent_workflow_status", mode="before")
    @classmethod
    def parse_workflow_status(cls, v: Any) -> Any:
        if isinstance(v, str):
            try:
                return json.loads(v)
            except Exception:
                return v
        return v


class CDSSRequest(BaseModel):
    patient_id: int
    symptoms: str
    consultation_id: Optional[int] = None


class CDSSResponse(BaseModel):
    recommendation: str
    evidence: List[Any] = []
    agent_workflow_status: Optional[Union[Dict[str, Any], str]] = None
    warnings: List[str] = []
