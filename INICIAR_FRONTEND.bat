@echo off
cd /d "%~dp0"
set NG_CLI_ANALYTICS=false
echo === Frontend del sistema de correspondencia ===
echo.
if exist frontend\angular.json goto instalado
echo Creando el proyecto Angular. Puede tardar varios minutos...
call npx --yes @angular/cli@22 new frontend --routing --ssr=false --ai-config=none --skip-git --defaults --package-manager=npm
if not exist frontend\angular.json goto error

:instalado
cd frontend
if exist node_modules\@angular\core goto iniciar
echo Instalando librerias...
call npm install

:iniciar
echo.
echo Iniciando. Se abrira el navegador. No cierre esta ventana.
call npm start -- --open
pause
exit /b 0

:error
echo.
echo No se pudo crear el proyecto. Envie una captura de esta ventana.
pause
exit /b 1
