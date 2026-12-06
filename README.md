# Sistema web de seguimiento y monitoreo de correspondencia

Prototipo funcional del Trabajo de Grado (Taller de Grado I) de la carrera de Ingeniería de Sistemas, Universidad Salesiana de Bolivia.

- **Autor:** Josmel Aldo Yañez Trujillo
- **Docente guía:** Epifanio Johnny Flores Flores
- **Caso de estudio:** Subalcaldía del Distrito Municipal 6 (SADM-6) de la ciudad de El Alto
- **Gestión:** 2026

> Todos los datos que aparecen en las capturas y en los ejemplos de este repositorio son ficticios. El repositorio no contiene contraseñas, claves ni información confidencial de la institución.

## 1. Problema

En la SADM-6 la correspondencia se gestiona con hojas de ruta en papel y un cuaderno de registro. Con este método es difícil saber en qué unidad está una hoja de ruta, quién la tiene, desde cuándo y cuánto plazo le queda. Esto causa demoras, extravíos y registros incompletos.

## 2. Objetivo general

Desarrollar un sistema web de seguimiento y monitoreo de correspondencia que apoye las hojas de ruta de la SADM-6 y permita saber, en todo momento, dónde está cada trámite, quién lo tiene y en qué plazo debe atenderse.

## 3. Beneficiarios

- Personal de Despacho, jefes de las cuatro unidades, técnicos de apoyo y archivista de la SADM-6.
- Vecinos que realizan trámites en la Subalcaldía, que obtienen respuestas más rápidas.

## 4. Idea de solución

El sistema **complementa** la hoja de ruta física (que sigue siendo el documento original). Cada hoja se registra en el sistema, se deriva entre unidades con un plazo en días hábiles y queda guardado todo su recorrido, con la fecha, la hora y el usuario de cada acción.

## 5. Componentes

| Capa | Tecnología | Carpeta |
|---|---|---|
| Interfaz web (cliente) | Angular, spartan/ui y Tailwind CSS | `frontend/` |
| Servidor (lógica y API) | Node.js, Express y TypeScript | `backend/` |
| Base de datos, usuarios y archivos | PostgreSQL en Supabase (Auth y Storage) | `database/` |

Módulos del sistema:

1. **Registro, recepción y derivación:** creación de la hoja de ruta con su código de trámite; bandeja donde el destinatario acepta o rechaza.
2. **Monitoreo y búsqueda:** búsqueda por código y ubicación actual con el recorrido completo de inicio a fin.
3. **Alertas de plazos:** contador regresivo en días hábiles y aviso de trámites por vencer o vencidos.
4. **Reportes e historial:** consultas y exportación a Excel; todo queda registrado con fecha, hora y usuario.
5. **Conclusión y archivo:** el jefe concluye, Despacho verifica y el archivista registra el archivo con número de fojas.
6. **Usuarios y roles:** Administrador, Despacho, jefe de unidad, técnico y archivista, cada uno con permisos propios.

## 6. Funcionamiento previsto (escenario de uso)

Escenario de demostración con datos ficticios:

| Paso | Quién | Entrada | Resultado esperado |
|---|---|---|---|
| 1 | Despacho | Registra una hoja de ruta nueva (tipo de trámite, remitente ficticio, foto de la hoja física) | La hoja queda registrada con su código de trámite |
| 2 | Despacho | Deriva la hoja a una de las cuatro unidades con un plazo | La hoja aparece en la bandeja del jefe de unidad con contador regresivo |
| 3 | Jefe de unidad | Acepta la hoja y la deriva a un técnico de su unidad | El recorrido registra quién la recibió y cuándo |
| 4 | Jefe de unidad | Concluye el trámite | La hoja pasa a Despacho para su verificación |
| 5 | Despacho y archivista | Verifican y archivan con número de fojas | La hoja queda archivada y consultable |
| 6 | Cualquier usuario | Busca la hoja por su código | Se muestra su ubicación y su recorrido completo |

## 7. Capturas de pantalla

Todas las capturas usan datos ficticios.

**Inicio de sesión**

![Inicio de sesión](docs/01-inicio-de-sesion.png)

**Alertas de plazos (jefe de unidad):** rojo = vencida, amarillo = por vencer, verde = a tiempo.

![Pendientes y alertas](docs/04-pendientes-y-alertas.png)

**Bandeja del jefe de unidad, con contador regresivo y botones Aceptar y Rechazar**

![Bandeja en tarjetas](docs/05-bandeja-jefe-de-unidad.png)

![Bandeja en tabla](docs/06-bandeja-vista-tabla.png)

**Inicio de Despacho, con el resumen de hojas por estado y tipo**

![Inicio de Despacho](docs/07-inicio-despacho.png)

**Lista de hojas de ruta y registro de una hoja nueva**

![Hojas de ruta](docs/08-hojas-de-ruta.png)

![Crear hoja de ruta](docs/09-crear-hoja-de-ruta.png)

**Detalle de una hoja y su recorrido completo**

![Detalle de la hoja](docs/10-detalle-hoja-concluida.png)

![Recorrido de la hoja](docs/11-recorrido-de-la-hoja.png)

**Archivo**

![Archivo](docs/12-archivo.png)

**Gestión de usuarios (administrador)**

![Usuarios](docs/13-usuarios.png)

## 8. Resultados esperados y criterios de evaluación futura

Las metas se medirán en Taller de Grado II, antes y después de usar el sistema:

- 100 % de las hojas de ruta con todas sus derivaciones registradas (responsable, fecha y hora).
- Tiempo para ubicar una hoja de ruta menor a 1 minuto.
- Facilidad de uso: puntaje SUS de 68 o más y 90 % o más de las tareas completadas sin ayuda.
- Todos los trámites con plazo y estado visibles.
- Menos casos de extravío o reposición de documentos que antes del sistema.

## 9. Limitaciones

- Es un prototipo: no incluye todavía el portal de consulta ciudadana ni la conexión con el sistema de la Alcaldía central.
- La validación con usuarios reales y la medición de los indicadores se realizan en Taller de Grado II.
- No está publicado en un servidor de producción; se ejecuta en un computador local conectado a un proyecto de Supabase.

## 10. Cómo ejecutarlo

### Requisitos

- Node.js 20 o superior y npm.
- Una cuenta gratuita en [Supabase](https://supabase.com) (proyecto nuevo, plan Free).

### Paso 1. Crear la base de datos en Supabase

1. Crear un proyecto nuevo en Supabase.
2. En **SQL Editor**, ejecutar en este orden el contenido de:
   1. `database/01_esquema_v2.sql`
   2. En **Authentication > Users**, crear un usuario con el correo `admin@sadm6.local` y una contraseña propia.
   3. `database/02_primer_administrador.sql` (reemplazar `PONER_CI` por un número de carnet ficticio).
   4. `database/03_envio_a_archivo.sql`
   5. (Opcional, solo para ver la demostración) `database/04_datos_demo.sql`: carga usuarios y hojas de ruta ficticias, con plazos en rojo, amarillo y verde. Antes de ejecutarlo, reemplazar `PONER_CLAVE_DEMO` por una contraseña propia. Usuarios demo (todos con esa contraseña): `despacho.demo`, `jefe.infra.demo`, `jefe.finanzas.demo`, `jefe.juridica.demo`, `jefe.humano.demo`, `tec.verdes.demo`, `tec.transporte.demo`, `archivista.demo` y `admin.demo`.
3. En **Project Settings > API** copiar la URL del proyecto y las claves; en **Project Settings > Database** copiar la cadena de conexión.

### Paso 2. Configurar y encender el servidor (backend)

```bash
cd backend
npm install
copy .env.example .env      # en Linux o Mac: cp .env.example .env
```

Abrir `backend/.env` y completar los valores con los datos del proyecto de Supabase propio (el archivo `.env` está en `.gitignore` y nunca debe subirse):

```
PORT=3000
FRONTEND_URL=http://localhost:4200
DATABASE_URL=
SUPABASE_URL=
SUPABASE_PUBLISHABLE_KEY=
SUPABASE_SECRET_KEY=
```

Luego:

```bash
npm run dev
```

Comprobar en el navegador: <http://localhost:3000/api/health>

### Paso 3. Encender la interfaz (frontend)

En otra terminal:

```bash
cd frontend
npm install
npm start
```

Abrir <http://localhost:4200> e ingresar con el usuario administrador creado en el paso 1.

En Windows también se pueden usar los archivos `backend/INICIAR_BACKEND.bat` y `INICIAR_FRONTEND.bat`.

## 11. Estructura del repositorio

```
backend/     Servidor Express + TypeScript (módulos por funcionalidad)
frontend/    Interfaz Angular
database/    Scripts SQL de la base de datos
docs/        Capturas de pantalla de la demostración
```

## 12. Seguridad

- Las claves y la cadena de conexión se leen de variables de entorno (`.env`), que no se versionan.
- Los permisos se controlan por rol en el servidor, y la base de datos tiene seguridad por filas (RLS) habilitada.
- No se deben usar datos reales de la institución en este repositorio.
