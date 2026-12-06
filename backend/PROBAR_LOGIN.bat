@echo off
cd /d "%~dp0"
echo === Prueba de inicio de sesion ===
echo El backend debe estar encendido en otra ventana.
echo.
call node scripts\probar-login.mjs
echo.
pause
