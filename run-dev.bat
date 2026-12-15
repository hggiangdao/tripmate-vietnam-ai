@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"

echo ============================================================================
echo   TripMate Vietnam - Full-Stack Local Launcher (Windows, No Docker)
echo ============================================================================
echo.

REM 1. Check Python virtual environment for ai_service
if not exist ".venv\Scripts\python.exe" (
    echo [Setup] Creating Python virtual environment .venv...
    python -m venv .venv
    if errorlevel 1 (
        echo [Error] Python 3.10+ is required in PATH.
        pause
        exit /b 1
    )
    echo [Setup] Installing ai_service dependencies...
    ".venv\Scripts\pip.exe" install -r "ai_service\requirements.txt"
)

REM 2. Check Node.js dependencies for /server and /client
if not exist "server\node_modules" (
    echo [Setup] Installing /server dependencies...
    pushd server
    call npm install
    popd
)

if not exist "client\node_modules" (
    echo [Setup] Installing /client dependencies...
    pushd client
    call npm install
    popd
)

REM 3. Warn if .env files are missing
if not exist ".env" (
    if not exist "ai_service\.env" (
        echo [Warning] Missing .env for AI API keys. Copy ai_service\.env.example to .env and add GROQ_API_KEY / TAVILY_API_KEY.
    )
)
if not exist "server\.env" (
    echo [Warning] Missing server\.env. Copy server\.env.example to server\.env and set MONGODB_URI / JWT secrets.
)

echo.
set "PYTHONPATH=%~dp0ai_service"

echo [1/3] Launching AI Service (FastAPI + LangGraph) on http://127.0.0.1:8000 ...
start "TripMate AI Service (Port 8000)" /D "%~dp0" cmd /k .venv\Scripts\python.exe -m uvicorn src.main:app --host 127.0.0.1 --port 8000

echo [2/3] Launching Backend API (Node.js + Express + MongoDB) on http://localhost:5000 ...
start "TripMate Backend API (Port 5000)" /D "%~dp0server" cmd /k npm run dev

echo [3/3] Launching Frontend Web (React + Vite) on http://localhost:5173 ...
start "TripMate Frontend Web (Port 5173)" /D "%~dp0client" cmd /k npm run dev

echo.
echo All 3 services are starting in separate windows!
echo   - Frontend Web : http://localhost:5173
echo   - Backend API  : http://localhost:5000/api/health
echo   - AI Service   : http://127.0.0.1:8000/health
echo.
echo Opening browser in 4 seconds...
timeout /t 4 /nobreak >nul
start "" "http://localhost:5173"

endlocal
