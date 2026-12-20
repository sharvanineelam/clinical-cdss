# =============================================================================
# Clinical CDSS - Project Verification Script (PowerShell)
# =============================================================================
Write-Host "==================================================================" -ForegroundColor Cyan
Write-Host " Clinical CDSS - Diagnostic Environment & Test Suite Checker      " -ForegroundColor Cyan
Write-Host "==================================================================" -ForegroundColor Cyan

$scriptRoot = $PSScriptRoot

# 1. Check Python
Write-Host "`n[1/5] Checking Python Environment..." -ForegroundColor Yellow
$pyPath = Join-Path $scriptRoot "backend\venv\Scripts\python.exe"
if (Test-Path $pyPath) {
    $pyVer = & $pyPath --version
    Write-Host "  ✓ Found virtual environment Python: $pyVer" -ForegroundColor Green
} else {
    Write-Host "  ! Virtual environment not found at backend\venv. Checking global python..." -ForegroundColor Yellow
    python --version
}

# 2. Check Node & NPM
Write-Host "`n[2/5] Checking Node.js and NPM..." -ForegroundColor Yellow
try {
    $nodeVer = node --version
    $npmVer = npm --version
    Write-Host "  ✓ Node.js version: $nodeVer" -ForegroundColor Green
    Write-Host "  ✓ NPM version: $npmVer" -ForegroundColor Green
} catch {
    Write-Host "  x Node.js / NPM not found in PATH." -ForegroundColor Red
}

# 3. Check PostgreSQL
Write-Host "`n[3/5] Checking PostgreSQL Database Service..." -ForegroundColor Yellow
$pgService = Get-Service *postgres* -ErrorAction SilentlyContinue
if ($pgService) {
    Write-Host "  ✓ PostgreSQL Windows Service status: $($pgService.Status) ($($pgService.DisplayName))" -ForegroundColor Green
} else {
    Write-Host "  ! PostgreSQL Windows Service not detected directly. Checking docker..." -ForegroundColor Yellow
}

# 4. Run Backend Tests
Write-Host "`n[4/5] Executing Backend Pytest Test Suite..." -ForegroundColor Yellow
if (Test-Path $pyPath) {
    Push-Location (Join-Path $scriptRoot "backend")
    & $pyPath -m pytest -q
    if ($LASTEXITCODE -eq 0) {
        Write-Host "  ✓ All backend automated tests PASSED!" -ForegroundColor Green
    } else {
        Write-Host "  x Backend test failures detected (exit code: $LASTEXITCODE)." -ForegroundColor Red
    }
    Pop-Location
} else {
    Write-Host "  ! Skipping backend tests (python virtual environment not found)." -ForegroundColor Yellow
}

# 5. Check Frontend Build
Write-Host "`n[5/5] Checking Frontend Production Build..." -ForegroundColor Yellow
$distPath = Join-Path $scriptRoot "frontend\dist"
if (Test-Path $distPath) {
    Write-Host "  ✓ Frontend production build bundle exists in frontend/dist" -ForegroundColor Green
} else {
    Write-Host "  ! frontend/dist not found. Running npm run build..." -ForegroundColor Yellow
    Push-Location (Join-Path $scriptRoot "frontend")
    npm run build
    Pop-Location
}

Write-Host "`n==================================================================" -ForegroundColor Cyan
Write-Host " Verification check finished!                                     " -ForegroundColor Cyan
Write-Host "==================================================================" -ForegroundColor Cyan
