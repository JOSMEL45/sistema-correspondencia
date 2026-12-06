@echo off
cd /d "%~dp0"
echo === Cambiar contrasena del administrador ===
echo Usuario: admin
echo Minimo 8 caracteres.
echo.
call node scripts\cambiar-clave-admin.mjs
echo.
pause
