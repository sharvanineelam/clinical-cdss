@echo off
REM Start the Clinical CDSS FastAPI Backend
echo Starting Clinical CDSS Backend on http://localhost:8000 ...
python -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
