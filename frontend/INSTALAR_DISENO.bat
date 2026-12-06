@echo off
cd /d "%~dp0"
echo === Instalando librerias de diseno ===
echo - Angular Material y CDK: ventanas, tablas, menu lateral, calendario, avisos
echo - Atkinson Hyperlegible Next: tipografia
echo - Material Symbols: iconos
echo.
echo Cierre antes la ventana de INICIAR_FRONTEND si esta abierta.
pause
call npm install @angular/material@22 @angular/cdk@22 @fontsource-variable/atkinson-hyperlegible-next material-symbols || goto error
echo.
echo LIBRERIAS INSTALADAS CORRECTAMENTE
echo Avise en el chat y luego vuelva a abrir INICIAR_FRONTEND.
pause
exit /b 0
:error
echo.
echo No se pudo instalar. Envie una captura de esta ventana.
pause
exit /b 1
