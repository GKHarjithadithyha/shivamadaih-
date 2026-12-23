@echo off
cd /d "%~dp0"
".venv\Scripts\python.exe" review.py
if errorlevel 1 pause
