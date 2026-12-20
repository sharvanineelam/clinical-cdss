# Clinical CDSS - Troubleshooting & Common Errors Resolution

This guide provides targeted remedies for common issues encountered during setup, testing, or development on Windows.

---

## 1. Port Collisions (Port 8000 or 5173 In Use)

### Symptom:
`[Errno 10048] error while attempting to bind on address ('127.0.0.1', 8000): only one usage of each socket address is normally permitted`

### Solution:
Run the provided stop script from the root folder:
```powershell
.\stop.ps1
```
Or manually locate and terminate the process:
```powershell
Get-NetTCPConnection -LocalPort 8000 | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force }
Get-NetTCPConnection -LocalPort 5173 | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force }
```

---

## 2. PowerShell Script Execution Restrictions

### Symptom:
`File ...\Activate.ps1 cannot be loaded because running scripts is disabled on this system.`

### Solution:
Allow local execution in your active PowerShell session:
```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
```

---

## 3. PostgreSQL Database Connection Failure

### Symptom:
`sqlalchemy.exc.OperationalError: connection to server at "localhost", port 5432 failed: Connection refused`

### Solution:
1. Verify the Windows PostgreSQL service is running:
   ```powershell
   Get-Service *postgres*
   Start-Service postgresql-x64-16
   ```
2. Or use the lightweight SQLite fallback by changing `backend/.env`:
   ```ini
   DATABASE_URL=sqlite+aiosqlite:///./clinical_cdss.db
   ```

---

## 4. Passlib / Bcrypt Wrap Bug Collision

### Symptom:
`ValueError: password cannot be longer than 72 bytes` during password hashing.

### Solution:
This project uses direct `bcrypt` salting (`bcrypt.hashpw` and `bcrypt.checkpw`) inside `backend/app/auth/security.py`, bypassing the passlib 72-byte dummy wrap test bug on Python 3.11+.

---

## 5. Missing Greenlet in SQLAlchemy Async

### Symptom:
`sqlalchemy.exc.MissingGreenlet: greenlet_spawn has not been called; can't call await_only() here.`

### Solution:
Ensure model relationships define `lazy="selectin"` (as configured across all models in `backend/app/models/`), and ensure endpoints call `await db.refresh(instance)` after flushing updates prior to Pydantic response serialization.
