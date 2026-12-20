import asyncio
from typing import AsyncGenerator
import pytest
import pytest_asyncio
from httpx import AsyncClient, ASGITransport
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker, AsyncSession
from sqlalchemy.pool import StaticPool

from app.database import Base, get_db
from app.main import app
from app.models.user import User
from app.models.doctor import DoctorProfile
from app.models.patient import PatientProfile
from app.auth.security import hash_password, create_access_token

# Use in-memory SQLite with StaticPool so all async connections share the same memory DB
TEST_DATABASE_URL = "sqlite+aiosqlite:///:memory:"

test_engine = create_async_engine(
    TEST_DATABASE_URL,
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)

TestingSessionLocal = async_sessionmaker(
    bind=test_engine,
    class_=AsyncSession,
    expire_on_commit=False,
    autocommit=False,
    autoflush=False,
)


@pytest_asyncio.fixture(scope="session", autouse=True)
async def prepare_database():
    """Create all tables in the test SQLite database once for the test session."""
    async with test_engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    yield
    async with test_engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)


@pytest_asyncio.fixture
async def db_session() -> AsyncGenerator[AsyncSession, None]:
    """Provide a scoped async session for a test."""
    async with TestingSessionLocal() as session:
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise
        finally:
            await session.close()


@pytest_asyncio.fixture
async def client(db_session: AsyncSession) -> AsyncGenerator[AsyncClient, None]:
    """Test client overriding the get_db dependency."""
    async def override_get_db() -> AsyncGenerator[AsyncSession, None]:
        yield db_session

    app.dependency_overrides[get_db] = override_get_db
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac
    app.dependency_overrides.clear()


@pytest_asyncio.fixture
async def admin_user(db_session: AsyncSession) -> User:
    """Create or return an admin user."""
    from sqlalchemy import select
    user = (await db_session.execute(select(User).where(User.email == "admin@test.local"))).scalar_one_or_none()
    if not user:
        user = User(
            email="admin@test.local",
            hashed_password=hash_password("AdminPass123!"),
            full_name="Admin Test User",
            role="admin",
            is_active=True,
        )
        db_session.add(user)
        await db_session.flush()
    return user


@pytest_asyncio.fixture
async def admin_headers(admin_user: User) -> dict:
    token = create_access_token({"sub": str(admin_user.id), "role": admin_user.role})
    return {"Authorization": f"Bearer {token}"}


@pytest_asyncio.fixture
async def doctor_user(db_session: AsyncSession) -> User:
    """Create or return a doctor user with profile."""
    from sqlalchemy import select
    from sqlalchemy.orm import selectinload
    stmt = (
        select(User)
        .options(selectinload(User.doctor_profile))
        .where(User.email == "doctor1@test.local")
    )
    user = (await db_session.execute(stmt)).scalar_one_or_none()
    if not user:
        user = User(
            email="doctor1@test.local",
            hashed_password=hash_password("DoctorPass123!"),
            full_name="Dr. Test Physician",
            role="doctor",
            is_active=True,
        )
        db_session.add(user)
        await db_session.flush()

        profile = DoctorProfile(
            user_id=user.id,
            specialization="Cardiology",
            license_number="TEST-DOC-1001",
            department="Cardiology Dept",
            years_of_experience=10,
        )
        db_session.add(profile)
        await db_session.flush()
        user = (await db_session.execute(stmt)).scalar_one()
    return user


@pytest_asyncio.fixture
async def doctor_headers(doctor_user: User) -> dict:
    token = create_access_token({"sub": str(doctor_user.id), "role": doctor_user.role})
    return {"Authorization": f"Bearer {token}"}


@pytest_asyncio.fixture
async def doctor2_user(db_session: AsyncSession) -> User:
    """Create or return a second doctor user with profile."""
    from sqlalchemy import select
    from sqlalchemy.orm import selectinload
    stmt = (
        select(User)
        .options(selectinload(User.doctor_profile))
        .where(User.email == "doctor2@test.local")
    )
    user = (await db_session.execute(stmt)).scalar_one_or_none()
    if not user:
        user = User(
            email="doctor2@test.local",
            hashed_password=hash_password("DoctorPass123!"),
            full_name="Dr. Second Physician",
            role="doctor",
            is_active=True,
        )
        db_session.add(user)
        await db_session.flush()

        profile = DoctorProfile(
            user_id=user.id,
            specialization="Neurology",
            license_number="TEST-DOC-2002",
            department="Neurology Dept",
            years_of_experience=5,
        )
        db_session.add(profile)
        await db_session.flush()
        user = (await db_session.execute(stmt)).scalar_one()
    return user


@pytest_asyncio.fixture
async def doctor2_headers(doctor2_user: User) -> dict:
    token = create_access_token({"sub": str(doctor2_user.id), "role": doctor2_user.role})
    return {"Authorization": f"Bearer {token}"}


@pytest_asyncio.fixture
async def patient_user(db_session: AsyncSession, doctor_user: User) -> User:
    """Create or return a patient user assigned to doctor_user."""
    from sqlalchemy import select
    from sqlalchemy.orm import selectinload
    stmt = (
        select(User)
        .options(selectinload(User.patient_profile))
        .where(User.email == "patient1@test.local")
    )
    user = (await db_session.execute(stmt)).scalar_one_or_none()
    if not user:
        user = User(
            email="patient1@test.local",
            hashed_password=hash_password("PatientPass123!"),
            full_name="Patient One Test",
            role="patient",
            is_active=True,
        )
        db_session.add(user)
        await db_session.flush()

        doc_prof = (await db_session.execute(select(DoctorProfile).where(DoctorProfile.user_id == doctor_user.id))).scalar_one_or_none()
        doc_id = doc_prof.id if doc_prof else None

        profile = PatientProfile(
            user_id=user.id,
            allergies="Penicillin",
            assigned_doctor_id=doc_id,
        )
        db_session.add(profile)
        await db_session.flush()
        user = (await db_session.execute(stmt)).scalar_one()
    return user


@pytest_asyncio.fixture
async def patient_headers(patient_user: User) -> dict:
    token = create_access_token({"sub": str(patient_user.id), "role": patient_user.role})
    return {"Authorization": f"Bearer {token}"}


@pytest_asyncio.fixture
async def patient2_user(db_session: AsyncSession) -> User:
    """Create or return a second independent patient user."""
    from sqlalchemy import select
    from sqlalchemy.orm import selectinload
    stmt = (
        select(User)
        .options(selectinload(User.patient_profile))
        .where(User.email == "patient2@test.local")
    )
    user = (await db_session.execute(stmt)).scalar_one_or_none()
    if not user:
        user = User(
            email="patient2@test.local",
            hashed_password=hash_password("PatientPass123!"),
            full_name="Patient Two Test",
            role="patient",
            is_active=True,
        )
        db_session.add(user)
        await db_session.flush()

        profile = PatientProfile(
            user_id=user.id,
            allergies="None",
            assigned_doctor_id=None,
        )
        db_session.add(profile)
        await db_session.flush()
        user = (await db_session.execute(stmt)).scalar_one()
    return user


@pytest_asyncio.fixture
async def patient2_headers(patient2_user: User) -> dict:
    token = create_access_token({"sub": str(patient2_user.id), "role": patient2_user.role})
    return {"Authorization": f"Bearer {token}"}
