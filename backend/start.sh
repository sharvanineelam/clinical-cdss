#!/usr/bin/env bash
# Start the Clinical CDSS FastAPI Backend
echo "Starting Clinical CDSS Backend..."
python -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
