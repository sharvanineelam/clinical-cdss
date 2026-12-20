# =============================================================================
# Clinical CDSS - Windows Launch Script (PowerShell)
# =============================================================================
Write-Host "==================================================================" -ForegroundColor Cyan
Write-Host " Launching Clinical CDSS Platform (Backend & Frontend)            " -ForegroundColor Cyan
Write-Host "==================================================================" -ForegroundColor Cyan

$scriptRoot = $PSScriptRoot

# Backend launcher (runs venv python directly, avoiding activation script restrictions)
Write-Host "`nStarting FastAPI backend server at http://127.0.0.1:8000..." -ForegroundColor Yellow
$backendCmd = "cd '$scriptRoot\backend'; .\venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload"
Start-Process powershell -ArgumentList "-ExecutionPolicy", "Bypass", "-NoExit", "-Command", $backendCmd

# Frontend launcher
Write-Host "Starting React Vite frontend dev server at http://localhost:5173..." -ForegroundColor Yellow
$frontendCmd = "cd '$scriptRoot\frontend'; npm run dev"
Start-Process powershell -ArgumentList "-ExecutionPolicy", "Bypass", "-NoExit", "-Command", $frontendCmd

Write-Host "`n[SUCCESS] Both development processes launched in separate windows!" -ForegroundColor Green
Write-Host "  -> Backend Swagger API Docs: http://127.0.0.1:8000/docs" -ForegroundColor Cyan
Write-Host "  -> Backend Health Probe:     http://127.0.0.1:8000/health" -ForegroundColor Cyan
Write-Host "  -> Frontend Web Application: http://localhost:5173" -ForegroundColor Cyan
Write-Host "`nTo stop the servers, run .\stop.ps1 or close the opened terminal windows." -ForegroundColor Yellow
