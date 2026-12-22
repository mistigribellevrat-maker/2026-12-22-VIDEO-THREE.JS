@echo off
chcp 65001 >nul
title Atelier 3D
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 goto :sansnode
node -e "const [a,b]=process.versions.node.split('.').map(Number); process.exit(a>22||(a===22&&b>=19)?0:1)"
if errorlevel 1 goto :sansnode
node serveur.mjs --ouvrir
if errorlevel 1 pause
exit /b

:sansnode
echo.
echo   Node.js est absent ou trop ancien sur cet ordinateur.
echo   Double-clique d'abord sur installer.bat, puis relance lancer.bat.
echo.
pause
exit /b 1
