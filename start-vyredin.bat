@echo off
title Vyredin Discord Bot
cd /d "%~dp0"

:: Wait 15 seconds on startup so Wi-Fi/internet has time to connect
timeout /t 15 /nobreak >nul

:loop
echo Starting Vyredin...
node src/index.js
echo Vyredin stopped. Retrying in 15 seconds...
timeout /t 15 /nobreak >nul
goto loop
