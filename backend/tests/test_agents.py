"""Unit and workflow tests for Clinical CDSS multi-agent LangGraph system."""

import pytest
import asyncio
from unittest.mock import patch, MagicMock

from app.agents.state import ClinicalState
from app.agents.nodes import (
    patient_info_agent,
    safety_triage_agent,
    clinical_analysis_agent,
    evidence_retrieval_agent,
    evidence_verification_agent,
    clinical_summary_agent,
    MANDATORY_CLINICAL_DISCLAIMER
)
from app.agents.graph import get_clinical_graph
from app.agents.runner import ClinicalAgentRunner, get_agent_runner


class TestPatientInfoAgent:
    """Tests for symptom validation and structured parsing."""

    def test_patient_info_agent_valid_symptoms(self):
        state: ClinicalState = {
            "patient_id": 10,
            "symptoms": "Patient reports mild cough and sore throat for 3 days",
            "patient_info": {
                "age": 34,
                "gender": "Female",
                "medical_history": ["Seasonal allergies"],
                "allergies": ["Penicillin"]
            },
            "consultation_id": 1,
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
            "completed": False
        }

        update = patient_info_agent(state)

        assert "validated_info" in update
        val_info = update["validated_info"]
        assert len(val_info["extracted_symptoms"]) > 0
        assert val_info["estimated_severity"] == "mild"
        assert val_info["duration"] == "3 days"
        assert val_info["patient_demographics"]["age"] == 34
        assert val_info["patient_demographics"]["allergies"] == ["Penicillin"]
        assert update["current_agent"] == "patient_info"
        assert len(update["workflow_status"]) == 1


class TestSafetyTriageAgent:
    """Tests for RED FLAG identification and triage scoring."""

    def test_safety_triage_emergency_chest_pain(self):
        state: ClinicalState = {
            "patient_id": 20,
            "symptoms": "Sudden severe crushing chest pain radiating to left jaw, with difficulty breathing and diaphoresis",
            "patient_info": {"age": 58, "gender": "Male"},
            "consultation_id": 2,
            "validated_info": {
                "extracted_symptoms": ["chest pain", "difficulty breathing"],
                "estimated_severity": "severe"
            },
            "clinical_analysis": None,
            "retrieved_evidence": None,
            "verification_result": None,
            "safety_assessment": None,
            "clinical_summary": None,
            "workflow_status": [],
            "errors": [],
            "warnings": [],
            "current_agent": "patient_info",
            "completed": False
        }

        update = safety_triage_agent(state)

        assessment = update["safety_assessment"]
        assert assessment["triage_level"] == "emergency"
        assert "chest pain" in assessment["red_flags"]
        assert "difficulty breathing" in assessment["red_flags"]
        assert len(update["warnings"]) > 0
        assert any("CRITICAL SAFETY ALERT" in w for w in update["warnings"])

    def test_safety_triage_non_emergency(self):
        state: ClinicalState = {
            "patient_id": 21,
            "symptoms": "Mild runny nose, sneezing, and slight scratchy throat for 2 days",
            "patient_info": {"age": 25, "gender": "Female"},
            "consultation_id": 3,
            "validated_info": {
                "extracted_symptoms": ["runny nose", "sneezing"],
                "estimated_severity": "mild"
            },
            "clinical_analysis": None,
            "retrieved_evidence": None,
            "verification_result": None,
            "safety_assessment": None,
            "clinical_summary": None,
            "workflow_status": [],
            "errors": [],
            "warnings": [],
            "current_agent": "patient_info",
            "completed": False
        }

        update = safety_triage_agent(state)

        assessment = update["safety_assessment"]
        assert assessment["triage_level"] == "standard"
        assert len(assessment["red_flags"]) == 0


class TestEvidenceAndVerificationAgents:
    """Tests for grounded RAG evidence retrieval and claim verification."""

    def test_evidence_retrieval_empty_knowledge_base(self):
        state: ClinicalState = {
            "patient_id": 30,
            "symptoms": "Low grade fever and fatigue",
            "patient_info": None,
            "consultation_id": None,
            "validated_info": {"extracted_symptoms": ["fever", "fatigue"]},
            "clinical_analysis": None,
            "retrieved_evidence": None,
            "verification_result": None,
            "safety_assessment": None,
            "clinical_summary": None,
            "workflow_status": [],
            "errors": [],
            "warnings": [],
            "current_agent": "clinical_analysis",
            "completed": False
        }

        with patch("app.agents.nodes.get_rag_pipeline") as mock_get_pipe:
            mock_pipe = MagicMock()
            mock_pipe.retriever.retrieve.return_value = MagicMock(
                has_results=False,
                chunks=[],
                query="Low grade fever and fatigue fever fatigue"
            )
            mock_get_pipe.return_value = mock_pipe

            update = evidence_retrieval_agent(state)

            evidence = update["retrieved_evidence"]
            assert evidence["has_evidence"] is False
            assert len(evidence["chunks"]) == 0
            assert "No matching clinical evidence found" in evidence["message"]

    def test_evidence_verification_rule_based_fallback(self):
        state: ClinicalState = {
            "patient_id": 31,
            "symptoms": "Type 2 diabetes with elevated glucose",
            "patient_info": None,
            "consultation_id": None,
            "validated_info": None,
            "clinical_analysis": {
                "analysis_text": "Consider initiation of metformin pharmacologic therapy for glycemic control."
            },
            "retrieved_evidence": {
                "has_evidence": True,
                "chunks": [
                    {
                        "text": "Metformin therapy is first-line pharmacologic treatment for type 2 diabetes glycemic control.",
                        "source_document": "diabetes_guidelines.pdf"
                    }
                ]
            },
            "verification_result": None,
            "safety_assessment": None,
            "clinical_summary": None,
            "workflow_status": [],
            "errors": [],
            "warnings": [],
            "current_agent": "evidence_retrieval",
            "completed": False
        }

        update = evidence_verification_agent(state)
        v_res = update["verification_result"]

        assert v_res["status"] in ("verified", "partially_verified")
        assert len(v_res["supported_findings"]) > 0


class TestClinicalSummaryAgent:
    """Tests for summary generation with disclaimers and completion flag."""

    def test_clinical_summary_generation(self):
        state: ClinicalState = {
            "patient_id": 40,
            "symptoms": "Persistent dry cough",
            "patient_info": {"age": 45, "gender": "Male"},
            "consultation_id": 5,
            "validated_info": {
                "extracted_symptoms": ["dry cough"],
                "estimated_severity": "moderate"
            },
            "safety_assessment": {
                "triage_level": "standard",
                "red_flags": [],
                "escalation_guidance": "Standard appointment"
            },
            "clinical_analysis": {
                "analysis_text": "Differential includes post-viral cough, GERD, and ACE inhibitor cough.",
                "disclaimer": MANDATORY_CLINICAL_DISCLAIMER
            },
            "retrieved_evidence": {
                "has_evidence": True,
                "chunks": [{"text": "Chronic cough guidelines", "source_document": "cough.pdf"}],
                "sources": ["cough.pdf"],
                "retrieval_count": 1
            },
            "verification_result": {
                "status": "partially_verified",
                "supported_findings": ["cough"],
                "unsupported_findings": []
            },
            "clinical_summary": None,
            "workflow_status": [],
            "errors": [],
            "warnings": [],
            "current_agent": "evidence_verification",
            "completed": False
        }

        update = clinical_summary_agent(state)

        assert update["completed"] is True
        assert update["current_agent"] == "clinical_summary"
        summary = update["clinical_summary"]
        assert summary["patient_id"] == 40
        assert summary["triage_level"] == "standard"
        assert MANDATORY_CLINICAL_DISCLAIMER in summary["narrative"]


class TestFullGraphWorkflow:
    """Tests for end-to-end multi-agent graph execution."""

    @pytest.mark.asyncio
    async def test_full_graph_execution_llm_unavailable(self):
        runner = ClinicalAgentRunner()

        result = await runner.run(
            patient_id=99,
            symptoms="Severe chest pain radiating to left shoulder and jaw with shortness of breath",
            patient_info={"age": 62, "gender": "Male", "medical_history": ["Hypertension", "Dyslipidemia"]}
        )

        assert result["success"] is True
        assert result["completed"] is True
        assert result["patient_id"] == 99

        # Safety screening checked
        safety = result["safety_assessment"]
        assert safety is not None
        assert safety["triage_level"] == "emergency"
        assert "chest pain" in safety["red_flags"]

        # Summary compiled
        summary = result["clinical_summary"]
        assert summary is not None
        assert MANDATORY_CLINICAL_DISCLAIMER in summary["disclaimer"]

        # All 6 agents recorded in workflow status
        agents_run = [item["agent"] for item in result["workflow_status"]]
        expected_sequence = [
            "patient_info",
            "safety_triage",
            "clinical_analysis",
            "evidence_retrieval",
            "evidence_verification",
            "clinical_summary"
        ]
        for expected_agent in expected_sequence:
            assert expected_agent in agents_run

    def test_sync_runner_execution(self):
        runner = get_agent_runner()
        result = runner.run_sync(
            patient_id=77,
            symptoms="Mild tension headache after screen work",
            patient_info={"age": 28, "gender": "Non-binary"}
        )

        assert result["success"] is True
        assert result["completed"] is True
        assert result["safety_assessment"]["triage_level"] == "standard"
        assert len(result["safety_assessment"]["red_flags"]) == 0
