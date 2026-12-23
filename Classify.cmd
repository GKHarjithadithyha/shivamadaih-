@echo off
cd /d "%~dp0"
".venv\Scripts\python.exe" classify.py
if errorlevel 1 exit /b 1
".venv\Scripts\python.exe" review.py --verify
pause
