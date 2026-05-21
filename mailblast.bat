@echo off
:: ═══════════════════════════════════════════════════════════════════════════
::  MailBlast – Windows Launcher
::  Double-click this file to install and launch MailBlast
:: ═══════════════════════════════════════════════════════════════════════════

title MailBlast v1.0.0

echo.
echo   ╔═══════════════════════════════════════╗
echo   ║        MailBlast  v1.0.0              ║
echo   ║   Bulk Email Sender ^· Eel + Python   ║
echo   ╚═══════════════════════════════════════╝
echo.

set VENV_DIR=.venv
set VENV_PY=%VENV_DIR%\Scripts\python.exe
set VENV_PIP=%VENV_DIR%\Scripts\pip.exe

:: ── Check Python ─────────────────────────────────────────────────────────────
where python >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Python not found. Install Python 3.9+ from https://python.org
    pause
    exit /b 1
)

for /f "tokens=2" %%v in ('python --version 2^>^&1') do set PYVER=%%v
echo [INFO]  Python %PYVER% detected.

:: ── Create venv if needed ─────────────────────────────────────────────────────
if not exist "%VENV_DIR%" (
    echo [INFO]  Creating virtual environment...
    python -m venv %VENV_DIR%
    if errorlevel 1 ( echo [ERROR] Failed to create venv. & pause & exit /b 1 )
    echo [OK]    Virtual environment created.
)

:: ── Install dependencies ──────────────────────────────────────────────────────
if not exist "%VENV_DIR%\Lib\site-packages\eel" (
    echo [INFO]  Installing dependencies ^(first run, please wait^)...
    %VENV_PIP% install --upgrade pip --quiet
    %VENV_PIP% install eel bottle gevent geventwebsocket --quiet
    if errorlevel 1 ( echo [ERROR] Dependency install failed. & pause & exit /b 1 )
    echo [OK]    Dependencies installed.
)

:: ── Launch ─────────────────────────────────────────────────────────────────────
echo [INFO]  Starting MailBlast...
%VENV_PY% app.py

if errorlevel 1 (
    echo.
    echo [ERROR] MailBlast exited with an error.
    pause
)
