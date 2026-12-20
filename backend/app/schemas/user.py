import re
from datetime import datetime, date
from typing import Optional, Any
from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

EMAIL_REGEX = re.compile(r"^[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+$")


class UserBase(BaseModel):
    email: str = Field(..., max_length=255)
    full_name: str
    role: str = Field(..., pattern="^(doctor|patient|admin)$")

    @field_validator("email")
    @classmethod
    def validate_email(cls, v: str) -> str:
        v = v.strip().lower()
        if not EMAIL_REGEX.match(v):
            raise ValueError("Invalid email format")
        return v


class UserCreate(UserBase):
    password: str = Field(..., min_length=6)
    phone: Optional[str] = None
    # Doctor registration fields
    specialization: Optional[str] = None
    license_number: Optional[str] = None
    department: Optional[str] = None
    bio: Optional[str] = None
    years_of_experience: Optional[int] = 0
    # Patient registration fields
    date_of_birth: Optional[date] = None
    gender: Optional[str] = None
    blood_group: Optional[str] = None


class UserLogin(BaseModel):
    email: str = Field(..., max_length=255)
    password: str

    @field_validator("email")
    @classmethod
    def validate_email(cls, v: str) -> str:
        v = v.strip().lower()
        if not EMAIL_REGEX.match(v):
            raise ValueError("Invalid email format")
        return v


class UserUpdate(BaseModel):
    full_name: Optional[str] = None
    email: Optional[str] = None
    is_active: Optional[bool] = None
    role: Optional[str] = Field(None, pattern="^(doctor|patient|admin)$")

    @field_validator("email")
    @classmethod
    def validate_email(cls, v: Optional[str]) -> Optional[str]:
        if v is not None:
            v = v.strip().lower()
            if not EMAIL_REGEX.match(v):
                raise ValueError("Invalid email format")
        return v


class UserResponse(BaseModel):
    id: int
    email: str
    full_name: str
    role: str
    is_active: bool
    patient_id: Optional[int] = None
    doctor_id: Optional[int] = None
    created_at: datetime
    updated_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)

    @model_validator(mode="before")
    @classmethod
    def extract_profile_ids(cls, v: Any) -> Any:
        if isinstance(v, dict):
            return v
        # ORM object - safely extract without triggering async lazy loading
        v_dict = getattr(v, "__dict__", {})
        p_id = getattr(v, "patient_id", None)
        if p_id is None and "patient_profile" in v_dict and v_dict["patient_profile"] is not None:
            p_id = v_dict["patient_profile"].id

        d_id = getattr(v, "doctor_id", None)
        if d_id is None and "doctor_profile" in v_dict and v_dict["doctor_profile"] is not None:
            d_id = v_dict["doctor_profile"].id

        return {
            "id": getattr(v, "id"),
            "email": getattr(v, "email"),
            "full_name": getattr(v, "full_name"),
            "role": getattr(v, "role"),
            "is_active": getattr(v, "is_active", True),
            "patient_id": p_id,
            "doctor_id": d_id,
            "created_at": getattr(v, "created_at", datetime.now()),
            "updated_at": getattr(v, "updated_at", None),
        }


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: Optional[UserResponse] = None


class TokenData(BaseModel):
    user_id: Optional[int] = None
    role: Optional[str] = None
