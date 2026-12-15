@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo ============================================================
echo   TripMate Vietnam AI - Multi-Agent Travel Planner
echo ============================================================
if not exist ".venv\Scripts\python.exe" (
    echo [1/2] Dang tao moi truong ao .venv...
    python -m venv .venv
    echo [2/2] Dang cai dat thu vien...
    .\.venv\Scripts\pip.exe install -r requirements.txt
)
.\.venv\Scripts\python.exe -m src.main
pause
