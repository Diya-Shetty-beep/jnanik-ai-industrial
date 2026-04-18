@echo off
echo Starting Industrial Intelligence Dashboard...
echo.

echo [1/2] Starting FastAPI backend on port 8000...
start "Jnanik Backend" cmd /k "python -m uvicorn main:app --reload --port 8000"

timeout /t 2 /nobreak >nul

echo [2/2] Starting React frontend on port 5173...
start "Jnanik Frontend" cmd /k "cd industrial-dashboard && npm run dev"

echo.
echo Dashboard running at: http://localhost:5173
echo Backend API at:       http://localhost:8000
echo.
pause
