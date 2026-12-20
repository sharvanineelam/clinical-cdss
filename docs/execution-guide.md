# Beginner-Friendly Windows Execution Guide
## Complete Step-by-Step Instructions for Windows 10/11 & VS Code

This guide provides copy-paste-ready commands to set up, configure, and run the **Clinical CDSS Platform** on your Windows computer.

---

### Step 1: Extract the Final ZIP Archive
1. Right-click `clinical-cdss-complete.zip`.
2. Click **Extract All...**.
3. Choose a destination folder (for example, `C:\Projects\clinical-cdss`).
4. Click **Extract**.

---

### Step 2: Open the Project in VS Code
1. Open **Visual Studio Code**.
2. Go to **File -> Open Folder...**.
3. Select the extracted `clinical-cdss` root folder.
4. Open the integrated terminal by pressing `Ctrl + \`` (or **Terminal -> New Terminal**). Ensure PowerShell is your terminal shell.

---

### Step 3: Verify Installed Software
Run these commands in PowerShell:
```powershell
python --version
node --version
npm --version
```
- **Expected Python version:** Python 3.10 or 3.11 (e.g., `Python 3.11.x`).
- **Expected Node version:** Node 18 or 20 (e.g., `v20.x.x`).

---

### Step 4 & 5: Set Up the Backend Virtual Environment
Run the following in the project root:
```powershell
cd backend
python -m venv venv
.\venv\Scripts\Activate.ps1
```
*(If PowerShell shows a script execution error, run `Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass` and then run `.\venv\Scripts\Activate.ps1` again).*

Install the backend dependencies:
```powershell
pip install --upgrade pip
pip install -r requirements.txt
```

---

### Step 6 & 7: PostgreSQL Database Setup
You have two simple options:

#### Option A: Native PostgreSQL (Installed on Windows)
1. Open PowerShell as Administrator or open `SQL Shell (psql)` from the Start menu.
2. Connect to postgres as superuser:
   ```powershell
   & "C:\Program Files\PostgreSQL\16\bin\psql.exe" -U postgres
   ```
3. In the SQL prompt, execute:
   ```sql
   CREATE DATABASE clinical_cdss_db;
   CREATE USER clinical_cdss_app WITH ENCRYPTED PASSWORD 'cdss_app_password';
   GRANT ALL PRIVILEGES ON DATABASE clinical_cdss_db TO clinical_cdss_app;
   \c clinical_cdss_db
   GRANT ALL ON SCHEMA public TO clinical_cdss_app;
   \q
   ```

#### Option B: Docker Compose (If Docker Desktop is installed)
In the project root:
```powershell
docker compose up -d db
```

#### Option C: Lightweight SQLite Fallback (No PostgreSQL install required)
If you do not have PostgreSQL installed, you can use SQLite immediately by setting:
`DATABASE_URL=sqlite+aiosqlite:///./clinical_cdss.db` in `backend/.env`.

---

### Step 8, 9 & 10: Configure Backend `.env` & Generate JWT Secret
In the `backend` directory:
1. Generate a 64-character cryptographic JWT secret:
   ```powershell
   python -c "import secrets; print(secrets.token_urlsafe(64))"
   ```
   *(Copy the generated random key).*

2. Create `backend/.env` from `.env.example`:
   ```powershell
   Copy-Item .env.example .env
   ```

3. Open `backend/.env` in VS Code and set:
   ```ini
   DATABASE_URL=postgresql+asyncpg://clinical_cdss_app:cdss_app_password@localhost:5432/clinical_cdss_db
   DATABASE_URL_SYNC=postgresql://clinical_cdss_app:cdss_app_password@localhost:5432/clinical_cdss_db
   SECRET_KEY=paste_your_generated_key_here
   ```

---

### Step 11 & 12: Apply Migrations & Seed Default Accounts
Run these commands from `backend/` with your virtual environment active:
```powershell
# Apply database migrations
alembic upgrade head

# Seed synthetic demo doctors, patients, and initial admin account
python seed_data.py
```
**Default Created Credentials (for testing):**
- **Admin:** `admin@cdss.local` / `Admin123!@#`
- **Doctor:** `dr.smith@cdss.local` / `Doctor123!@#`
- **Doctor 2:** `dr.jones@cdss.local` / `Doctor123!@#`
- **Patient:** `james.patient@cdss.local` / `Patient123!@#`

---

### Step 13 & 14: Start the Backend Server
In the backend terminal:
```powershell
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```
Verify the backend is live:
- Swagger Interactive Documentation: **http://127.0.0.1:8000/docs**
- Health Status Probe: **http://127.0.0.1:8000/health**

---

### Step 15 & 16: Start the Frontend Application
1. In VS Code, open a **Second Terminal** (`Terminal -> New Terminal`).
2. Navigate to `frontend`:
   ```powershell
   cd frontend
   npm install
   npm run dev
   ```
3. Open your browser to: **http://localhost:5173**

---

### Step 17: How to Test Each Role
1. **Admin Portal:**
   - Log in with `admin@cdss.local` / `Admin123!@#`.
   - View system statistics, activate/deactivate user accounts, inspect audit trails at `/admin/audit-logs`, and upload clinical knowledge PDFs at `/admin/knowledge`.
2. **Doctor Portal:**
   - Log in with `dr.smith@cdss.local` / `Doctor123!@#`.
   - Access the patient directory, review appointments, write digital prescriptions, and open **Decision Support (CDSS)** at `/doctor/cdss`.
3. **Patient Portal:**
   - Log in with `james.patient@cdss.local` / `Patient123!@#`.
   - Submit symptoms using the **Symptom Checker**, upload diagnostic laboratory PDF reports, and view doctor-approved recommendations.

---

### Step 18: Testing RAG & Multi-Agent CDSS
1. Log in as **Admin** (`admin@cdss.local`).
2. Go to **Knowledge Repository** (`/admin/knowledge`).
3. Click **Upload Document**, choose `knowledge_docs/cardiology_clinical_guidelines.txt`, and click **Upload**.
4. Click **Ingest to Chroma** to index the guideline into the vector store.
5. Log in as **Doctor** (`dr.smith@cdss.local`).
6. Navigate to **Decision Support (CDSS)** (`/doctor/cdss`).
7. Enter a clinical case presentation (e.g., *"Patient reports chest pressure with mild dyspnea on exertion"*).
8. Click **Run Multi-Agent Analysis** to observe the 6-agent LangGraph execution pipeline with retrieved citations and safety guards.

---

### Step 19: Stopping and Restarting
- To stop the servers: Press `Ctrl + C` in both terminal windows, or run `.\stop.ps1`.
- To launch again quickly: Run `.\start.ps1`.

---

### Step 20: Troubleshooting Common Issues
- **`MissingGreenlet` error during queries:** Check that models use `lazy="selectin"` on relationships or refresh after flush.
- **`Port 8000 or 5173 already in use`:** Run `.\stop.ps1` from the project root to release the ports.
- **`PostgreSQL connection refused`:** Ensure the `postgresql-x64-16` service is running in Windows Services (`services.msc`), or switch to SQLite fallback in `backend/.env`.
- **`ModuleNotFoundError`:** Confirm your terminal prompt shows `(venv)` indicating the virtual environment is activated.
