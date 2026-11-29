@echo off
rem Arranca Premade Analytics desde el código (sin construir el instalador).
rem Necesita Node.js (https://nodejs.org). La primera vez instala las dependencias.
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo No encuentro Node.js. Instala la version LTS desde https://nodejs.org y vuelve a abrir este archivo.
  pause
  exit /b 1
)
if not exist node_modules (
  echo Instalando dependencias, solo la primera vez...
  call npm install
  if errorlevel 1 ( echo Fallo al instalar. & pause & exit /b 1 )
)
call npm start
