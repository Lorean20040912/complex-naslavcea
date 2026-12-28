@echo off
title Demo La Beciul din Stanca - nu inchideti fereastra
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0demo.ps1" %*
pause
