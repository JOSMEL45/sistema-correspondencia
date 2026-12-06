-- =====================================================
-- SISTEMA DE CONTROL DE CORRESPONDENCIA - SADM-6
-- Script para Supabase (PostgreSQL)
-- Ejecutar UNA sola vez en: Supabase > SQL Editor
-- =====================================================
begin;

-- ---------- CATALOGOS Y PERSONAL ----------
create table roles (
  id           smallint generated always as identity primary key,
  nombre       text not null unique,
  descripcion  text
);

create table unidades (
  id               int generated always as identity primary key,
  nombre           text not null unique,
  id_unidad_padre  int references unidades(id),
  puede_iniciar    boolean not null default false,  -- puede crear hojas de ruta
  participa_ruta   boolean not null default false,  -- unidad principal del recorrido
  activo           boolean not null default true,
  check (id_unidad_padre <> id)
);

create table cargos (
  id         int generated always as identity primary key,
  nombre     text not null,
  id_unidad  int not null references unidades(id),
  activo     boolean not null default true,
  unique (nombre, id_unidad)
);

create table personas (
  id         int generated always as identity primary key,
  nombres    text not null,
  apellidos  text not null,
  ci         text not null unique,
  celular    text,
  sexo       char(1) check (sexo in ('M','F')),
  id_cargo   int not null references cargos(id),
  creado_en  timestamptz not null default now()
);

-- La contraseña y el correo los administra Supabase Auth (auth.users)
create table usuarios (
  id                  uuid primary key references auth.users(id),
  id_persona          int not null unique references personas(id),
  id_rol              smallint not null references roles(id),
  nombre_usuario      text unique,
  activo              boolean not null default true,   -- habilitado
  disponible          boolean not null default true,   -- no esta ausente
  fecha_habilitacion  timestamptz not null default now(),
  ultimo_acceso       timestamptz
);

-- Un solo jefe por unidad
alter table unidades add column id_jefe uuid unique references usuarios(id);

-- ---------- HOJAS DE RUTA ----------
create table correlativos (
  gestion        int primary key,
  ultimo_numero  int not null
);

create table hojas_ruta (
  id                     bigint generated always as identity primary key,
  correlativo            int not null,
  gestion                int not null,
  nro_tramite            text not null unique,        -- ej. 01041226
  fecha_ingreso          timestamptz not null default now(),
  cite                   text,
  referencia             text not null,
  procedencia            text,
  descripcion            text,
  observacion            text,
  categoria              text not null default 'rutinario'
                         check (categoria in ('urgente','prioritario','rutinario')),
  estado                 text not null default 'creada'
                         check (estado in ('creada','en_curso','concluida','anulada')),
  remitente_nombre       text not null,
  remitente_cargo        text,
  remitente_dependencia  text,
  remitente_contacto     text,
  id_usuario_creador     uuid not null references usuarios(id),
  fecha_conclusion       timestamptz,
  id_usuario_conclusion  uuid references usuarios(id),
  motivo_anulacion       text,
  unique (gestion, correlativo),
  check (estado <> 'anulada' or motivo_anulacion is not null),
  check (estado <> 'concluida'
         or (fecha_conclusion is not null and id_usuario_conclusion is not null))
);

create table proveidos (
  id      int generated always as identity primary key,
  texto   text not null unique,
  activo  boolean not null default true
);

create table derivaciones (
  id                  bigint generated always as identity primary key,
  id_hoja_ruta        bigint not null references hojas_ruta(id),
  nro_paso            int not null,
  id_usuario_origen   uuid not null references usuarios(id),
  id_usuario_destino  uuid not null references usuarios(id),
  id_unidad_origen    int not null references unidades(id),
  id_unidad_destino   int not null references unidades(id),
  proveido            text not null,
  observacion         text,
  fojas               int check (fojas >= 0),
  nro_carpeta         text,
  plazo_horas         int not null check (plazo_horas > 0),
  fecha_envio         timestamptz not null default now(),
  fecha_limite        timestamptz not null,
  estado              text not null default 'derivada'
                      check (estado in ('derivada','recibida','atendida',
                                        'rechazada','retractada','concluida')),
  fecha_respuesta     timestamptz,                    -- aceptacion o rechazo
  fecha_cierre        timestamptz,                    -- atendida, retractada o concluida
  motivo_rechazo      text,
  unique (id_hoja_ruta, nro_paso),
  unique (id, id_hoja_ruta),
  check (id_usuario_origen <> id_usuario_destino),
  check (estado <> 'rechazada' or motivo_rechazo is not null)
);

-- El original es unico: solo una derivacion activa por hoja de ruta
create unique index una_derivacion_activa
  on derivaciones (id_hoja_ruta)
  where estado in ('derivada','recibida');

create index derivaciones_bandeja on derivaciones (id_usuario_destino, estado);

create table documentos (
  id              bigint generated always as identity primary key,
  id_hoja_ruta    bigint not null references hojas_ruta(id),
  id_derivacion   bigint,
  clase           text not null check (clase in ('documento','respaldo')),
  nombre_archivo  text not null,
  ruta_archivo    text not null unique,               -- ruta en Supabase Storage
  tipo_mime       text not null,
  tamano_bytes    int not null check (tamano_bytes > 0 and tamano_bytes <= 2097152),
  subido_por      uuid not null references usuarios(id),
  subido_en       timestamptz not null default now(),
  foreign key (id_derivacion, id_hoja_ruta) references derivaciones (id, id_hoja_ruta),
  check (
    (clase = 'documento' and tipo_mime = 'application/pdf')
    or (clase = 'respaldo' and tipo_mime in ('image/jpeg','image/png')
        and id_derivacion is not null)
  )
);

create table auditoria (
  id           bigint generated always as identity primary key,
  id_usuario   uuid references usuarios(id),
  accion       text not null,
  tabla        text not null,
  id_registro  text,
  detalle      jsonb,
  fecha        timestamptz not null default now()
);

-- ---------- AUTOMATIZACIONES ----------
-- Numero de tramite: correlativo del año + DDMMAA (hora de Bolivia)
create function generar_nro_tramite() returns trigger
language plpgsql set search_path = public as $$
declare
  hoy  timestamp := now() at time zone 'America/La_Paz';
  n    int;
begin
  new.fecha_ingreso := now();
  new.gestion := extract(year from hoy);
  insert into correlativos (gestion, ultimo_numero) values (new.gestion, 1)
  on conflict (gestion) do update set ultimo_numero = correlativos.ultimo_numero + 1
  returning ultimo_numero into n;
  new.correlativo := n;
  new.nro_tramite := case when n < 10 then '0' || n else n::text end
                     || to_char(hoy, 'DDMMYY');
  return new;
end $$;

create trigger hoja_numero before insert on hojas_ruta
for each row execute function generar_nro_tramite();

create function proteger_nro_tramite() returns trigger
language plpgsql as $$
begin
  if (new.nro_tramite, new.correlativo, new.gestion, new.fecha_ingreso)
     is distinct from (old.nro_tramite, old.correlativo, old.gestion, old.fecha_ingreso) then
    raise exception 'El numero de tramite y la fecha de ingreso no se modifican';
  end if;
  return new;
end $$;

create trigger hoja_protegida before update on hojas_ruta
for each row execute function proteger_nro_tramite();

-- Numero de paso, fecha de envio y fecha limite
create function preparar_derivacion() returns trigger
language plpgsql set search_path = public as $$
begin
  select coalesce(max(nro_paso), 0) + 1 into new.nro_paso
  from derivaciones where id_hoja_ruta = new.id_hoja_ruta;
  new.fecha_envio := now();
  new.fecha_limite := new.fecha_envio + make_interval(hours => new.plazo_horas);
  return new;
end $$;

create trigger derivacion_nueva before insert on derivaciones
for each row execute function preparar_derivacion();

-- Sin foto de respaldo no se permite derivar (se revisa al confirmar la transaccion)
create function exigir_respaldo() returns trigger
language plpgsql set search_path = public as $$
begin
  if not exists (select 1 from documentos
                 where id_derivacion = new.id and clase = 'respaldo') then
    raise exception 'La derivacion necesita la foto de respaldo de la hoja de ruta';
  end if;
  return null;
end $$;

create constraint trigger derivacion_con_respaldo
after insert on derivaciones deferrable initially deferred
for each row execute function exigir_respaldo();

-- ---------- DATOS INICIALES ----------
insert into roles (nombre, descripcion) values
  ('Administrador',  'Gestiona usuarios, areas y catalogos'),
  ('Despacho',       'Crea hojas de ruta y deriva a las 4 unidades'),
  ('Jefe de unidad', 'Deriva dentro y fuera de su unidad y concluye'),
  ('Tecnico',        'Deriva solo dentro de su unidad');

insert into unidades (nombre, puede_iniciar, participa_ruta) values
  ('Despacho', true, true),
  ('Asesoría Jurídica (Contrataciones)', false, true),
  ('Finanzas y Administración', false, true),
  ('Infraestructura Pública', false, true),
  ('Desarrollo Humano', false, true);

insert into unidades (nombre, id_unidad_padre)
select v.nombre, u.id
from (values
  ('Áreas Verdes', 'Infraestructura Pública'),
  ('Transporte y Electricidad', 'Infraestructura Pública'),
  ('Archivo', 'Finanzas y Administración'),
  ('Caja', 'Finanzas y Administración')
) as v(nombre, padre)
join unidades u on u.nombre = v.padre;

insert into cargos (nombre, id_unidad)
select v.cargo, u.id
from (values
  ('Secretaria(o) de Despacho', 'Despacho'),
  ('Jefe de Unidad', 'Asesoría Jurídica (Contrataciones)'),
  ('Jefe de Unidad', 'Finanzas y Administración'),
  ('Jefe de Unidad', 'Infraestructura Pública'),
  ('Jefe de Unidad', 'Desarrollo Humano'),
  ('Responsable de Áreas Verdes', 'Áreas Verdes'),
  ('Responsable de Transporte y Electricidad', 'Transporte y Electricidad'),
  ('Archivista', 'Archivo'),
  ('Cajero', 'Caja')
) as v(cargo, unidad)
join unidades u on u.nombre = v.unidad;

insert into proveidos (texto) values
  ('Para su gentil atención'),
  ('Para su atención y fines consiguientes');

-- ---------- SEGURIDAD ----------
-- El navegador NO accede a las tablas; solo el backend de Node.js
do $$
declare t text;
begin
  foreach t in array array['roles','unidades','cargos','personas','usuarios',
    'correlativos','hojas_ruta','proveidos','derivaciones','documentos','auditoria']
  loop
    execute format('alter table %I enable row level security', t);
    execute format('revoke all on table %I from anon, authenticated', t);
  end loop;
end $$;

commit;
