@echo off
cd /d "%~dp0"

echo === 1. Comprobando Node.js ===
where node >nul 2>nul || goto sin_node
call node -v

if not exist node_modules\express goto instalar
if not exist node_modules\tsx goto instalar
if not exist node_modules\pg goto instalar
if not exist node_modules\@types\pg goto instalar
if not exist node_modules\@supabase\supabase-js goto instalar
if not exist node_modules\zod goto instalar
if not exist node_modules\express-rate-limit goto instalar
if not exist node_modules\multer goto instalar
if not exist node_modules\@types\multer goto instalar
goto configurar

:instalar
echo.
echo === 2. Instalando librerias (necesita internet, puede tardar) ===
call npm install express cors helmet dotenv pg @supabase/supabase-js zod express-rate-limit multer || goto error
call npm install -D typescript@6 tsx @types/node @types/express @types/cors @types/pg @types/multer || goto error

:configurar
echo.
echo === 3. Archivo de configuracion ===
if not exist .env copy .env.example .env >nul
if not exist .env goto error
echo Listo.

echo.
echo === 4. Encendiendo el servidor ===
echo Abra en el navegador: http://localhost:3000/api/health
echo No cierre esta ventana mientras use el sistema.
echo.
call npm run dev
goto fin

:sin_node
echo.
echo No se encontro Node.js en esta computadora.
echo Instale la version LTS desde https://nodejs.org y vuelva a abrir este archivo.
goto fin

:error
echo.
echo Hubo un error. Tome una captura de esta ventana.

:fin
echo.
pause
