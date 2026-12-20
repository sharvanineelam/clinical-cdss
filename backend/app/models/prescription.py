import json
from datetime import datetime
from typing import Optional, List, Any, TYPE_CHECKING
from sqlalchemy import String, Text, Boolean, DateTime, ForeignKey, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base

if TYPE_CHECKING:
    from app.models.patient import PatientProfile
    from app.models.doctor import DoctorProfile
    from app.models.consultation import Consultation


class Prescription(Base):
    __tablename__ = "prescriptions"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    patient_id: Mapped[int] = mapped_column(ForeignKey("patient_profiles.id", ondelete="CASCADE"), nullable=False)
    doctor_id: Mapped[int] = mapped_column(ForeignKey("doctor_profiles.id", ondelete="CASCADE"), nullable=False)
    consultation_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("consultations.id", ondelete="SET NULL"), nullable=True
    )
    # Stored as JSON serialized text for full SQLite and PostgreSQL compatibility
    medications: Mapped[str] = mapped_column(Text, nullable=False, default="[]")
    diagnosis: Mapped[str] = mapped_column(Text, nullable=False)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    # Relationships
    patient: Mapped["PatientProfile"] = relationship("PatientProfile", back_populates="prescriptions", lazy="selectin")
    doctor: Mapped["DoctorProfile"] = relationship("DoctorProfile", back_populates="prescriptions", lazy="selectin")
    consultation: Mapped[Optional["Consultation"]] = relationship("Consultation", back_populates="prescriptions", lazy="selectin")

    @property
    def medications_list(self) -> List[Any]:
        if not self.medications:
            return []
        try:
            return json.loads(self.medications)
        except Exception:
            return []

    @medications_list.setter
    def medications_list(self, value: List[Any]) -> None:
        self.medications = json.dumps(value)
