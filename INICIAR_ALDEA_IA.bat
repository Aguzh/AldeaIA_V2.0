@echo off
setlocal
title Aldea IA - Simulador Local
cd /d "%~dp0"

rem 1. Verificar que estamos en la carpeta del proyecto
if not exist "package.json" (
  echo [ERROR] No se encontro package.json en esta carpeta.
  pause
  exit /b 1
)

rem 2. Verificar que Node.js esta instalado
where node >nul 2>nul
if %errorlevel% neq 0 (
  echo [ERROR] No se encontro Node.js. Descargalo desde https://nodejs.org/
  pause
  exit /b 1
)

rem 3. Instalar dependencias si hace falta
if not exist "node_modules\vite\bin\vite.js" goto :install_deps
if not exist "node_modules\tsx\dist\cli.mjs" goto :install_deps
if not exist "node_modules\express\package.json" goto :install_deps
goto :start_app

:install_deps
echo Instalando dependencias locales...
call npm install --include=dev --no-audit --no-fund
if %errorlevel% neq 0 (
  call npm install --include=dev --legacy-peer-deps --no-audit --no-fund
)
if not exist "node_modules\vite\bin\vite.js" (
  echo [ERROR] No se pudieron instalar las dependencias.
  pause
  exit /b 1
)

:start_app
rem 4. Liberar el puerto 3000 si quedo algun proceso anterior colgado
for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":3000" ^| findstr "LISTENING"') do (
  echo Cerrando proceso previo en puerto 3000 (PID %%a)...
  taskkill /F /PID %%a >nul 2>nul
)

set "NODE_ENV="
echo Iniciando Aldea IA en http://localhost:3000 ...
start "" cmd /c "timeout /t 3 /nobreak >nul && start http://localhost:3000"
call npm run dev
pause
:start_app
rem 4. Liberar el puerto 3000 si hay un proceso viejo colgado
echo Verificando el puerto 3000 ...
for /f "tokens=5" %%p in ('netstat -ano ^| findstr ":3000" ^| findstr "LISTENING"') do (
  echo Cerrando proceso viejo en el puerto 3000 (PID %%p) ...
  taskkill /F /PID %%p >nul 2>nul
)

rem 5. Abrir el navegador y arrancar el servidor
echo Iniciando Aldea IA en http://localhost:3000 ...
start "" cmd /c "timeout /t 3 /nobreak >nul && start http://localhost:3000"
call npm run dev
pause
