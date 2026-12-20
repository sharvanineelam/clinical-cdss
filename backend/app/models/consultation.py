import json
from datetime import datetime
from typing import Optional, List, Any, TYPE_CHECKING
from sqlalchemy import String, Text, DateTime, ForeignKey, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base

if TYPE_CHECKING:
    from app.models.patient import PatientProfile
    from app.models.doctor import DoctorProfile
    from app.models.prescription import Prescription


class Consultation(Base):
    __tablename__ = "consultations"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    patient_id: Mapped[int] = mapped_column(ForeignKey("patient_profiles.id", ondelete="CASCADE"), nullable=False)
    doctor_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("doctor_profiles.id", ondelete="SET NULL"), nullable=True
    )
    symptoms: Mapped[str] = mapped_column(Text, nullable=False)
    clinical_notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    ai_recommendation: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    ai_evidence: Mapped[Optional[str]] = mapped_column(Text, nullable=True)  # JSON-encoded string
    agent_workflow_status: Mapped[Optional[str]] = mapped_column(Text, nullable=True)  # JSON-encoded string
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)
    updated_at: Mapped[Optional[datetime]] = mapped_column(DateTime, onupdate=func.now(), nullable=True)
    status: Mapped[str] = mapped_column(String(50), default="pending", nullable=False)  # pending, in_progress, completed

    # Relationships
    patient: Mapped["PatientProfile"] = relationship("PatientProfile", back_populates="consultations")
    doctor: Mapped[Optional["DoctorProfile"]] = relationship("DoctorProfile", back_populates="consultations")
    prescriptions: Mapped[List["Prescription"]] = relationship(
        "Prescription", back_populates="consultation"
    )

    @property
    def ai_evidence_parsed(self) -> Any:
        if not self.ai_evidence:
            return None
        try:
            return json.loads(self.ai_evidence)
        except Exception:
            return self.ai_evidence

    @property
    def agent_workflow_status_parsed(self) -> Any:
        if not self.agent_workflow_status:
            return None
        try:
            return json.loads(self.agent_workflow_status)
        except Exception:
            return self.agent_workflow_status
