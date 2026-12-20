import logging
from fastapi import APIRouter, Depends, HTTPException, status, Request
from sqlalchemy import select, func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import selectinload
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models.user import User
from app.models.doctor import DoctorProfile
from app.models.patient import PatientProfile
from app.schemas.user import UserCreate, UserLogin, UserResponse, Token
from app.auth.security import hash_password, verify_password, create_access_token
from app.auth.dependencies import get_current_user
from app.services.audit import create_audit_log
from app.utils.validators import validate_email_format

router = APIRouter(prefix="/api/auth", tags=["Authentication"])
logger = logging.getLogger(__name__)


@router.post("/register", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
async def register(
    user_in: UserCreate,
    request: Request,
    db: AsyncSession = Depends(get_db)
):
    """Register a new user account (doctor or patient) and create an empty profile."""
    if not validate_email_format(user_in.email):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid email format"
        )

    # Check email duplicate (case-insensitive)
    stmt = select(User).where(func.lower(User.email) == user_in.email)
    existing_user = (await db.execute(stmt)).scalar_one_or_none()
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email already registered"
        )

    # Disallow self-registering as admin directly via public endpoint
    if user_in.role == "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Cannot self-register as admin"
        )

    # Check duplicate license number for doctor registration before creating user
    clean_license = (user_in.license_number or "").strip() if user_in.license_number else None
    if user_in.role == "doctor" and clean_license:
        existing_lic = (
            await db.execute(select(DoctorProfile).where(DoctorProfile.license_number == clean_license))
        ).scalar_one_or_none()
        if existing_lic:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Medical license number already registered"
            )

    new_user = User(
        email=user_in.email,
        hashed_password=hash_password(user_in.password),
        full_name=user_in.full_name,
        role=user_in.role,
        is_active=True,
    )
    try:
        db.add(new_user)
        await db.flush()

        # Automatically initialize relevant profile
        if new_user.role == "patient":
            patient_profile = PatientProfile(
                user_id=new_user.id,
                date_of_birth=user_in.date_of_birth,
                gender=user_in.gender,
                blood_group=user_in.blood_group,
                phone=user_in.phone,
            )
            db.add(patient_profile)
            new_user.patient_profile = patient_profile
        elif new_user.role == "doctor":
            clean_spec = (user_in.specialization or "").strip() or "General Practitioner"
            doctor_profile = DoctorProfile(
                user_id=new_user.id,
                specialization=clean_spec,
                license_number=clean_license or f"LIC-{new_user.id:05d}",
                phone=user_in.phone,
                department=user_in.department,
                bio=user_in.bio,
                years_of_experience=user_in.years_of_experience or 0,
            )
            db.add(doctor_profile)
            new_user.doctor_profile = doctor_profile

        await db.flush()

        # Audit log
        client_ip = request.client.host if request.client else None
        await create_audit_log(
            db=db,
            user_id=new_user.id,
            action="USER_REGISTER",
            resource_type="User",
            resource_id=str(new_user.id),
            details=f"User registered with role {new_user.role}",
            ip_address=client_ip,
        )
    except IntegrityError as exc:
        await db.rollback()
        err_msg = str(exc).lower()
        logger.warning("Registration IntegrityError for %s: %s", user_in.email, exc)
        if "license_number" in err_msg:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Medical license number already registered",
            )
        if "email" in err_msg:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Email already registered",
            )
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Registration failed due to duplicate or invalid account data",
        )
    except HTTPException:
        raise
    except Exception as exc:
        await db.rollback()
        logger.exception("Unexpected error during user registration for %s: %s", user_in.email, exc)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error while creating account",
        )

    return new_user


@router.post("/login", response_model=Token)
async def login(
    login_data: UserLogin,
    request: Request,
    db: AsyncSession = Depends(get_db)
):
    """Authenticate user with email and password and return a JWT access token."""
    stmt = (
        select(User)
        .options(
            selectinload(User.doctor_profile),
            selectinload(User.patient_profile),
        )
        .where(User.email == login_data.email)
    )
    user = (await db.execute(stmt)).scalar_one_or_none()

    if not user or not verify_password(login_data.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User account is deactivated",
        )

    access_token = create_access_token(data={"sub": str(user.id), "role": user.role})

    # Audit log
    client_ip = request.client.host if request.client else None
    await create_audit_log(
        db=db,
        user_id=user.id,
        action="USER_LOGIN",
        resource_type="User",
        resource_id=str(user.id),
        details="User logged in successfully",
        ip_address=client_ip,
    )

    return Token(
        access_token=access_token,
        token_type="bearer",
        user=UserResponse.model_validate(user),
    )


@router.get("/me", response_model=UserResponse)
async def get_me(current_user: User = Depends(get_current_user)):
    """Retrieve details of the currently authenticated user."""
    return current_user
