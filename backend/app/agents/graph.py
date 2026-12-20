"""LangGraph workflow definition for Clinical CDSS multi-agent system.

Defines the StateGraph topology with sequential transitions:
patient_info_agent -> safety_triage_agent -> clinical_analysis_agent -> evidence_retrieval_agent -> evidence_verification_agent -> clinical_summary_agent -> END
"""

import logging
from typing import Any, Optional

from langgraph.graph import END, StateGraph

from app.agents.nodes import (
    clinical_analysis_agent,
    clinical_summary_agent,
    evidence_retrieval_agent,
    evidence_verification_agent,
    patient_info_agent,
    safety_triage_agent,
)
from app.agents.state import ClinicalState

logger = logging.getLogger(__name__)


def build_clinical_graph():
    """Build and compile the Clinical CDSS StateGraph workflow.

    Node names are registered to avoid collisions with ClinicalState channel names.
    """
    workflow = StateGraph(ClinicalState)

    # Add workflow nodes
    workflow.add_node("patient_info_agent", patient_info_agent)
    workflow.add_node("safety_triage_agent", safety_triage_agent)
    workflow.add_node("clinical_analysis_agent", clinical_analysis_agent)
    workflow.add_node("evidence_retrieval_agent", evidence_retrieval_agent)
    workflow.add_node("evidence_verification_agent", evidence_verification_agent)
    workflow.add_node("clinical_summary_agent", clinical_summary_agent)

    # Set entry point
    workflow.set_entry_point("patient_info_agent")

    # Define sequential edges
    workflow.add_edge("patient_info_agent", "safety_triage_agent")
    workflow.add_edge("safety_triage_agent", "clinical_analysis_agent")
    workflow.add_edge("clinical_analysis_agent", "evidence_retrieval_agent")
    workflow.add_edge("evidence_retrieval_agent", "evidence_verification_agent")
    workflow.add_edge("evidence_verification_agent", "clinical_summary_agent")
    workflow.add_edge("clinical_summary_agent", END)

    compiled = workflow.compile()
    logger.info("Clinical CDSS multi-agent workflow graph successfully compiled.")
    return compiled


# Singleton instance
_clinical_graph: Optional[Any] = None


def get_clinical_graph(force_recompile: bool = False):
    """Return the compiled singleton LangGraph clinical workflow."""
    global _clinical_graph
    if _clinical_graph is None or force_recompile:
        _clinical_graph = build_clinical_graph()
    return _clinical_graph
