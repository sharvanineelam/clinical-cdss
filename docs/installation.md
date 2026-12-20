# Clinical CDSS - Complete Installation & Deployment Guide

This guide covers deployment across Native Windows environments and containerized Docker setups.

---

## 1. Prerequisites Checklist
- **Operating System:** Windows 10/11, macOS, or Linux (Ubuntu 22.04+).
- **Python:** Python 3.11.x (with `pip` and `venv`).
- **Node.js:** Node.js v18.x or v20.x (with `npm`).
- **Database:** PostgreSQL 15/16 (or SQLite development fallback).
- **Docker (Optional):** Docker Desktop with Docker Compose v2+.

---

## 2. Windows Native Installation (Standard)

### Step 1: Clone or Extract Repository
```powershell
cd C:\Projects
# Ensure you are inside the clinical-cdss root directory
```

### Step 2: Backend Setup
```powershell
cd backend
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install --upgrade pip
pip install -r requirements.txt
```

### Step 3: Database & Environment Setup
1. Create PostgreSQL user and database:
   ```sql
   CREATE DATABASE clinical_cdss_db;
   CREATE USER clinical_cdss_app WITH ENCRYPTED PASSWORD 'cdss_app_password';
   GRANT ALL PRIVILEGES ON DATABASE clinical_cdss_db TO clinical_cdss_app;
   ```
2. Generate JWT secret and create `.env`:
   ```powershell
   python -c "import secrets; print(secrets.token_urlsafe(64))"
   Copy-Item .env.example .env
   ```
3. Run Alembic migrations and seed data:
   ```powershell
   alembic upgrade head
   python seed_data.py
   ```

### Step 4: Frontend Setup
```powershell
cd ..\frontend
npm install
npm run build   # Optional production build check
npm run dev     # Starts Vite development server at http://localhost:5173
```

---

## 3. Docker Compose Deployment (Alternative)

If Docker Desktop is installed, start the entire containerized stack with a single command:
```powershell
docker compose up --build -d
```
Services spun up:
- `cdss-db`: PostgreSQL 16 on port `5432`
- `cdss-backend`: FastAPI on port `8000`
- `cdss-frontend`: Nginx serving production build on port `80` (or `3000`)

To tear down:
```powershell
docker compose down
```
