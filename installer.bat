@echo off
chcp 65001 >nul
title Installation de l'Atelier 3D
cd /d "%~dp0"
echo.
echo   Installation de l'Atelier 3D (il faut internet)
echo.
where node >nul 2>nul
if errorlevel 1 goto :sansnode
node -e "const [a,b]=process.versions.node.split('.').map(Number); process.exit(a>22||(a===22&&b>=19)?0:1)"
if errorlevel 1 goto :vieuxnode
node serveur\installer.mjs
set CODE=%errorlevel%
pause
exit /b %CODE%

:sansnode
echo   Node.js n'est pas installé sur cet ordinateur.
set "ACTION=install"
goto :proposer

:vieuxnode
echo   La version de Node.js de cet ordinateur est trop ancienne (il faut 22.19 ou plus).
set "ACTION=upgrade"

:proposer
echo   Il peut être installé avec cette commande :
echo.
echo       winget %ACTION% --id OpenJS.NodeJS.LTS -e
echo.
where winget >nul 2>nul
if errorlevel 1 goto :alamain
set "REPONSE="
set /p "REPONSE=  L'exécuter maintenant ? Tape oui pour accepter : "
if /i not "%REPONSE%"=="oui" goto :alamain
call winget %ACTION% --id OpenJS.NodeJS.LTS -e
if errorlevel 1 goto :alamain
echo.
echo   Node.js est installé. FERME cette fenêtre, puis double-clique à nouveau sur installer.bat.
echo.
pause
exit /b 1

:alamain
echo.
echo   IL MANQUE QUELQUE CHOSE : Node.js 22.19 ou plus.
echo   Que faire : installe la version « LTS » depuis https://nodejs.org
echo   puis relance installer.bat.
echo.
pause
exit /b 1
