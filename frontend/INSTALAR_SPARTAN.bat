@echo off
chcp 65001 >nul
cd /d "%~dp0"
set NG_CLI_ANALYTICS=false
echo.
echo ==== 1/3 Instalando Tailwind CSS ====
call npm install -D tailwindcss @tailwindcss/postcss postcss
if errorlevel 1 goto error
echo.
echo ==== 2/3 Instalando spartan/ui, iconos Lucide y letra Inter ====
call npm install @spartan-ng/brain @ng-icons/core @ng-icons/lucide class-variance-authority clsx tailwind-merge tw-animate-css ngx-sonner @fontsource-variable/inter
if errorlevel 1 goto error
call npm install -D @spartan-ng/cli
if errorlevel 1 goto error
echo.
echo ==== 3/3 Copiando los componentes de spartan/ui al proyecto (libs\ui) ====
call npx ng g @spartan-ng/cli:ui all
if errorlevel 1 goto error
echo.
echo ============================================
echo   LISTO. Avisa en el chat: "ya esta"
echo ============================================
pause
exit /b 0
:error
echo.
echo *** Hubo un error. Saca una captura de esta ventana y enviala al chat. ***
pause
exit /b 1
