from typing import Optional, List, TYPE_CHECKING
from sqlalchemy import String, Integer, Text, ForeignKey
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base

if TYPE_CHECKING:
    from app.models.user import User
    from app.models.patient import PatientProfile
    from app.models.appointment import Appointment
    from app.models.consultation import Consultation
    from app.models.prescription import Prescription


class DoctorProfile(Base):
    __tablename__ = "doctor_profiles"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    specialization: Mapped[str] = mapped_column(String(255), nullable=False)
    license_number: Mapped[str] = mapped_column(String(100), unique=True, index=True, nullable=False)
    phone: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    department: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    bio: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    years_of_experience: Mapped[int] = mapped_column(Integer, default=0, nullable=False)

    # Relationships
    user: Mapped["User"] = relationship("User", back_populates="doctor_profile", lazy="selectin")
    assigned_patients: Mapped[List["PatientProfile"]] = relationship(
        "PatientProfile", back_populates="assigned_doctor"
    )
    appointments: Mapped[List["Appointment"]] = relationship(
        "Appointment", back_populates="doctor", cascade="all, delete-orphan"
    )
    consultations: Mapped[List["Consultation"]] = relationship(
        "Consultation", back_populates="doctor"
    )
    prescriptions: Mapped[List["Prescription"]] = relationship(
        "Prescription", back_populates="doctor", cascade="all, delete-orphan"
    )
