@echo off
title CBT Latihan Soal UT
cd /d "%~dp0"

echo ===================================================
echo   Memulai CBT Latihan Soal Universitas Terbuka
echo ===================================================

REM 1. Coba buka dengan node server jika node terpasang
where node >nul 2>&1
if %errorlevel% equ 0 (
    echo Menjalankan server lokal via Node.js...
    node server.js
    goto end
)

REM 2. Fallback: Buka dengan Edge izin file access
if exist "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe" (
    start "" "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe" --allow-file-access-from-files "%~dp0index.html"
    goto end
)

REM 3. Fallback browser default
start "" "%~dp0index.html"

:end
