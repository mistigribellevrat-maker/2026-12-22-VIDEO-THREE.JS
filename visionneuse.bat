@echo off
chcp 65001 >nul
title Visionneuse
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 goto :sansnode
echo Ouverture de la visionneuse...
node outils\atelier.mjs voir
if errorlevel 1 pause
exit /b

:sansnode
echo.
echo   Node.js est absent de cet ordinateur.
echo   Double-clique d'abord sur installer.bat, puis relance visionneuse.bat.
echo.
pause
exit /b 1
