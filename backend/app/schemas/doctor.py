from typing import Optional, Any
from pydantic import BaseModel, ConfigDict, model_validator
from app.schemas.user import UserResponse


class DoctorProfileBase(BaseModel):
    specialization: str
    license_number: str
    phone: Optional[str] = None
    department: Optional[str] = None
    bio: Optional[str] = None
    years_of_experience: int = 0


class DoctorProfileCreate(DoctorProfileBase):
    pass


class DoctorProfileUpdate(BaseModel):
    full_name: Optional[str] = None
    specialization: Optional[str] = None
    license_number: Optional[str] = None
    phone: Optional[str] = None
    department: Optional[str] = None
    bio: Optional[str] = None
    years_of_experience: Optional[int] = None
    experience_years: Optional[int] = None

    @model_validator(mode="before")
    @classmethod
    def resolve_experience_field(cls, values: Any) -> Any:
        if isinstance(values, dict):
            exp = values.get("years_of_experience")
            if exp is None:
                exp = values.get("experience_years")
            if exp is not None:
                try:
                    exp_int = int(exp)
                    values["years_of_experience"] = exp_int
                    values["experience_years"] = exp_int
                except (ValueError, TypeError):
                    pass
        return values


class DoctorProfileResponse(DoctorProfileBase):
    id: int
    user_id: int
    full_name: Optional[str] = None
    is_active: bool = True
    experience_years: Optional[int] = None
    user: Optional[UserResponse] = None

    model_config = ConfigDict(from_attributes=True)

    @model_validator(mode="before")
    @classmethod
    def populate_fields(cls, v: Any) -> Any:
        if hasattr(v, "years_of_experience"):
            # ORM instance
            v_dict = getattr(v, "__dict__", {})
            loaded_user = v_dict.get("user")
            return {
                "id": v.id,
                "user_id": v.user_id,
                "full_name": loaded_user.full_name if loaded_user else None,
                "is_active": loaded_user.is_active if loaded_user else True,
                "specialization": v.specialization,
                "license_number": v.license_number,
                "phone": v.phone,
                "department": v.department,
                "bio": v.bio,
                "years_of_experience": v.years_of_experience or 0,
                "experience_years": v.years_of_experience or 0,
                "user": loaded_user,
            }
        elif isinstance(v, dict):
            exp = v.get("years_of_experience") or v.get("experience_years") or 0
            v["years_of_experience"] = exp
            v["experience_years"] = exp
            if not v.get("full_name") and isinstance(v.get("user"), dict):
                v["full_name"] = v["user"].get("full_name")
        return v
