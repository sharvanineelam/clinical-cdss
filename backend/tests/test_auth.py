import pytest
from httpx import AsyncClient
from app.auth.security import hash_password, verify_password


@pytest.mark.asyncio
async def test_password_hashing():
    """Verify password hashing produces secure hashes and correctly verifies."""
    raw = "MySecretPassword123"
    hashed = hash_password(raw)
    assert hashed != raw
    assert verify_password(raw, hashed) is True
    assert verify_password("WrongPassword", hashed) is False


@pytest.mark.asyncio
async def test_register_valid_user(client: AsyncClient):
    """Register a new patient account with valid payload."""
    payload = {
        "email": "newpatient@test.local",
        "password": "SecurePassword123!",
        "full_name": "New Valid Patient",
        "role": "patient",
    }
    response = await client.post("/api/auth/register", json=payload)
    assert response.status_code == 201
    data = response.json()
    assert data["email"] == payload["email"]
    assert data["role"] == "patient"
    assert "hashed_password" not in data


@pytest.mark.asyncio
async def test_register_duplicate_email(client: AsyncClient):
    """Attempting to register with an existing email returns 400."""
    payload = {
        "email": "duplicate@test.local",
        "password": "SecurePassword123!",
        "full_name": "First Registration",
        "role": "patient",
    }
    res1 = await client.post("/api/auth/register", json=payload)
    assert res1.status_code == 201

    res2 = await client.post("/api/auth/register", json=payload)
    assert res2.status_code == 400
    assert "Email already registered" in res2.json()["detail"]


@pytest.mark.asyncio
async def test_register_invalid_email(client: AsyncClient):
    """Attempting to register with invalid email format returns 400 or 422."""
    payload = {
        "email": "not-an-email",
        "password": "SecurePassword123!",
        "full_name": "Bad Email User",
        "role": "patient",
    }
    response = await client.post("/api/auth/register", json=payload)
    assert response.status_code in (400, 422)


@pytest.mark.asyncio
async def test_login_success(client: AsyncClient):
    """Login with valid credentials returns bearer token."""
    email = "login_success@test.local"
    password = "CorrectPassword123!"

    # First register user
    reg_res = await client.post(
        "/api/auth/register",
        json={"email": email, "password": password, "full_name": "Login Tester", "role": "patient"},
    )
    assert reg_res.status_code == 201

    # Login
    response = await client.post(
        "/api/auth/login",
        json={"email": email, "password": password},
    )
    assert response.status_code == 200
    data = response.json()
    assert "access_token" in data
    assert data["token_type"] == "bearer"
    assert data["user"]["email"] == email


@pytest.mark.asyncio
async def test_login_wrong_password(client: AsyncClient):
    """Login with invalid password returns 401."""
    email = "wrong_pw@test.local"
    password = "CorrectPassword123!"

    await client.post(
        "/api/auth/register",
        json={"email": email, "password": password, "full_name": "Wrong Pw Tester", "role": "patient"},
    )

    response = await client.post(
        "/api/auth/login",
        json={"email": email, "password": "WrongPassword999!"},
    )
    assert response.status_code == 401
    assert "Incorrect email or password" in response.json()["detail"]


@pytest.mark.asyncio
async def test_protected_route_without_token(client: AsyncClient):
    """Accessing protected endpoint without authorization header returns 401."""
    response = await client.get("/api/auth/me")
    assert response.status_code == 401


@pytest.mark.asyncio
async def test_protected_route_invalid_token(client: AsyncClient):
    """Accessing protected endpoint with invalid or malformed token returns 401."""
    headers = {"Authorization": "Bearer invalid.token.value"}
    response = await client.get("/api/auth/me", headers=headers)
    assert response.status_code == 401


@pytest.mark.asyncio
async def test_doctor_and_patient_registration_and_login_flow(client: AsyncClient):
    """Register unique doctor and patient accounts, sign in with both, and verify duplicate checks."""
    # 1. Register new doctor
    doc_email = "new_reg_doctor@test.local"
    doc_pw = "DoctorPass123!"
    doc_reg = await client.post(
        "/api/auth/register",
        json={
            "email": doc_email,
            "password": doc_pw,
            "full_name": "Dr. Vikram Rao",
            "role": "doctor",
            "specialization": "Neurology",
            "license_number": "MD-NEURO-7788",
            "phone": "+1-555-0144",
        },
    )
    assert doc_reg.status_code == 201
    doc_data = doc_reg.json()
    assert doc_data["role"] == "doctor"
    assert doc_data["doctor_id"] is not None

    # 2. Sign in as new doctor
    doc_login = await client.post("/api/auth/login", json={"email": doc_email, "password": doc_pw})
    assert doc_login.status_code == 200
    assert doc_login.json()["user"]["role"] == "doctor"

    # 3. Duplicate license number rejected cleanly
    dup_lic = await client.post(
        "/api/auth/register",
        json={
            "email": "another_doc_diff_email@test.local",
            "password": doc_pw,
            "full_name": "Dr. Duplicate License",
            "role": "doctor",
            "specialization": "Neurology",
            "license_number": "MD-NEURO-7788",
        },
    )
    assert dup_lic.status_code == 400
    assert "license number" in dup_lic.json()["detail"].lower()

    # 4. Register new patient
    pat_email = "new_reg_patient@test.local"
    pat_pw = "PatientPass123!"
    pat_reg = await client.post(
        "/api/auth/register",
        json={
            "email": pat_email,
            "password": pat_pw,
            "full_name": "Ananya Verma",
            "role": "patient",
            "date_of_birth": "1996-08-21",
            "gender": "female",
            "blood_group": "B+",
            "phone": "+1-555-0188",
        },
    )
    assert pat_reg.status_code == 201
    pat_data = pat_reg.json()
    assert pat_data["role"] == "patient"
    assert pat_data["patient_id"] is not None

    # 5. Sign in as new patient
    pat_login = await client.post("/api/auth/login", json={"email": pat_email, "password": pat_pw})
    assert pat_login.status_code == 200
    assert pat_login.json()["user"]["role"] == "patient"

    # 6. Case-insensitive duplicate email rejected cleanly
    dup_email = await client.post(
        "/api/auth/register",
        json={
            "email": "NEW_REG_PATIENT@test.local",
            "password": pat_pw,
            "full_name": "Duplicate Patient",
            "role": "patient",
        },
    )
    assert dup_email.status_code == 400
    assert "already registered" in dup_email.json()["detail"].lower()
