"""State definition for Clinical CDSS LangGraph multi-agent workflow."""

from operator import add
from typing import Annotated, Any, Dict, List, Optional, TypedDict


class ClinicalState(TypedDict):
    """Clinical agent shared workflow state.

    Tracks patient demographics, symptoms, individual agent outputs,
    and cumulative status, error, and warning logs.
    """
    # Input
    patient_id: int
    symptoms: str
    patient_info: Optional[Dict[str, Any]]  # age, gender, medical history, allergies
    consultation_id: Optional[int]

    # Agent outputs
    validated_info: Optional[Dict[str, Any]]        # From Patient Info Agent
    clinical_analysis: Optional[Dict[str, Any]]     # From Clinical Analysis Agent
    retrieved_evidence: Optional[Dict[str, Any]]    # From Evidence Retrieval Agent
    verification_result: Optional[Dict[str, Any]]   # From Evidence Verification Agent
    safety_assessment: Optional[Dict[str, Any]]     # From Safety Agent
    clinical_summary: Optional[Dict[str, Any]]      # From Summary Agent

    # Workflow tracking
    workflow_status: Annotated[List[Dict[str, Any]], add]  # Status messages from each agent
    errors: Annotated[List[str], add]                      # Any errors
    warnings: Annotated[List[str], add]                    # Safety warnings
    current_agent: str
    completed: bool
