@echo off
rem Genera "Premade Analytics.exe" (el lanzador que actualiza desde GitHub y abre la app) en la carpeta del programa.
rem Usa el compilador de C# que ya trae Windows: no hace falta instalar nada.
cd /d "%~dp0"
set CSC=%WINDIR%\Microsoft.NET\Framework64\v4.0.30319\csc.exe
if not exist "%CSC%" set CSC=%WINDIR%\Microsoft.NET\Framework\v4.0.30319\csc.exe
set ICON=
if exist icon.ico set ICON=/win32icon:icon.ico
"%CSC%" /nologo /target:winexe /out:"..\..\Premade Analytics.exe" /r:System.Windows.Forms.dll /r:System.Drawing.dll %ICON% Launcher.cs
if errorlevel 1 ( echo Fallo al compilar. & pause & exit /b 1 )
echo Listo: "Premade Analytics.exe" en la carpeta del programa.
