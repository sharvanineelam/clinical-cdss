@echo off
title Clinical CDSS Launcher
echo ==================================================================
echo  Launching Clinical CDSS Platform (Backend ^& Frontend)
echo ==================================================================

set "ROOT_DIR=%~dp0"

echo Starting FastAPI Backend at http://127.0.0.1:8000...
start "Clinical CDSS Backend" cmd /k "cd /d "%ROOT_DIR%backend" && "%ROOT_DIR%backend\venv\Scripts\python.exe" -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload"

echo Starting React Vite Frontend at http://localhost:5173...
start "Clinical CDSS Frontend" cmd /k "cd /d "%ROOT_DIR%frontend" && npm run dev"

echo.
echo [SUCCESS] Both servers launched in separate windows!
echo   - Frontend: http://localhost:5173
echo   - Backend Docs: http://127.0.0.1:8000/docs
echo   - Backend Health: http://127.0.0.1:8000/health
echo.
pause
