"""Workflow runner for Clinical CDSS LangGraph multi-agent system.

Executes patient intake, safety screening, analysis, grounded retrieval,
verification, and clinical summary generation with end-to-end timing and exception handling.
"""

import asyncio
from datetime import datetime, timezone
import logging
import time
from typing import Any, Dict, Optional

from app.agents.graph import get_clinical_graph
from app.agents.state import ClinicalState

logger = logging.getLogger(__name__)


class ClinicalAgentRunner:
    """Executes the multi-agent clinical workflow graph with robust error handling."""

    def __init__(self, graph: Optional[Any] = None):
        self.graph = graph or get_clinical_graph()

    def _create_initial_state(
        self,
        patient_id: int,
        symptoms: str,
        patient_info: Optional[Dict[str, Any]] = None,
        consultation_id: Optional[int] = None
    ) -> ClinicalState:
        """Construct a validated initial ClinicalState dictionary."""
        return {
            "patient_id": patient_id,
            "symptoms": symptoms,
            "patient_info": patient_info or {},
            "consultation_id": consultation_id,
            "validated_info": None,
            "clinical_analysis": None,
            "retrieved_evidence": None,
            "verification_result": None,
            "safety_assessment": None,
            "clinical_summary": None,
            "workflow_status": [],
            "errors": [],
            "warnings": [],
            "current_agent": "start",
            "completed": False,
        }

    async def run(
        self,
        patient_id: int,
        symptoms: str,
        patient_info: Optional[Dict[str, Any]] = None,
        consultation_id: Optional[int] = None
    ) -> Dict[str, Any]:
        """Execute the multi-agent workflow asynchronously.

        Args:
            patient_id: Unique database ID of the patient.
            symptoms: Patient symptom narrative or chief complaint.
            patient_info: Optional dict with age, gender, medical history, allergies.
            consultation_id: Optional consultation/encounter reference ID.

        Returns:
            Dict containing final ClinicalState outputs, execution metrics, and workflow logs.
        """
        start_time = time.perf_counter()
        initial_state = self._create_initial_state(
            patient_id=patient_id,
            symptoms=symptoms,
            patient_info=patient_info,
            consultation_id=consultation_id
        )

        try:
            # LangGraph supports ainvoke natively; fallback to asyncio.to_thread if invoke
            if hasattr(self.graph, "ainvoke"):
                final_state = await self.graph.ainvoke(initial_state)
            else:
                final_state = await asyncio.to_thread(self.graph.invoke, initial_state)

            duration = round(time.perf_counter() - start_time, 3)

            return {
                "success": True,
                "execution_time_seconds": duration,
                "patient_id": patient_id,
                "consultation_id": consultation_id,
                "completed": final_state.get("completed", True),
                "validated_info": final_state.get("validated_info"),
                "safety_assessment": final_state.get("safety_assessment"),
                "clinical_analysis": final_state.get("clinical_analysis"),
                "retrieved_evidence": final_state.get("retrieved_evidence"),
                "verification_result": final_state.get("verification_result"),
                "clinical_summary": final_state.get("clinical_summary"),
                "workflow_status": final_state.get("workflow_status", []),
                "warnings": final_state.get("warnings", []),
                "errors": final_state.get("errors", []),
            }

        except Exception as exc:
            duration = round(time.perf_counter() - start_time, 3)
            logger.error(f"Error during clinical agent workflow execution: {exc}", exc_info=True)
            return {
                "success": False,
                "execution_time_seconds": duration,
                "patient_id": patient_id,
                "consultation_id": consultation_id,
                "completed": False,
                "validated_info": None,
                "safety_assessment": None,
                "clinical_analysis": None,
                "retrieved_evidence": None,
                "verification_result": None,
                "clinical_summary": None,
                "workflow_status": [
                    {
                        "agent": "runner",
                        "timestamp": datetime.now(timezone.utc).isoformat(),
                        "status": "error",
                        "message": f"Workflow failed: {str(exc)}"
                    }
                ],
                "warnings": ["Workflow execution encountered an unexpected error."],
                "errors": [str(exc)],
            }

    def run_sync(
        self,
        patient_id: int,
        symptoms: str,
        patient_info: Optional[Dict[str, Any]] = None,
        consultation_id: Optional[int] = None
    ) -> Dict[str, Any]:
        """Synchronous wrapper for executing the multi-agent workflow."""
        try:
            loop = asyncio.get_event_loop()
        except RuntimeError:
            loop = asyncio.new_event_loop()
            asyncio.set_event_loop(loop)

        if loop.is_running():
            import concurrent.futures
            with concurrent.futures.ThreadPoolExecutor() as pool:
                return pool.submit(
                    asyncio.run,
                    self.run(patient_id, symptoms, patient_info, consultation_id)
                ).result()
        else:
            return loop.run_until_complete(
                self.run(patient_id, symptoms, patient_info, consultation_id)
            )


# Singleton instance
_agent_runner: Optional[ClinicalAgentRunner] = None


def get_agent_runner(force_reload: bool = False) -> ClinicalAgentRunner:
    """Return the global ClinicalAgentRunner singleton instance."""
    global _agent_runner
    if _agent_runner is None or force_reload:
        _agent_runner = ClinicalAgentRunner()
    return _agent_runner
