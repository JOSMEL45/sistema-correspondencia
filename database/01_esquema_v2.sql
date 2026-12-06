-- =====================================================
-- SISTEMA DE CONTROL DE CORRESPONDENCIA - SADM-6
-- Version 2  |  Supabase (PostgreSQL)
-- Ejecutar UNA sola vez, en un proyecto nuevo: SQL Editor > Run
-- =====================================================
begin;

-- ---------- AREAS Y PERSONAL ----------
create table roles (
  id           smallint generated always as identity primary key,
  nombre       text not null unique,
  descripcion  text
);

create table unidades (
  id               int generated always as identity primary key,
  nombre           text not null unique,
  sigla            text,
  id_unidad_padre  int references unidades(id),      -- vacio = unidad principal
  puede_iniciar    boolean not null default false,   -- Despacho
  participa_ruta   boolean not null default false,
  es_archivo       boolean not null default false,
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
  id                      int generated always as identity primary key,
  nombres                 text not null,
  apellidos               text not null,
  ci                      text not null,
  ci_expedido             text not null default 'LP',
  celular                 text,
  celular_actualizado_en  timestamptz,
  correo                  text,
  sexo                    char(1) check (sexo in ('M','F')),
  id_cargo                int not null references cargos(id),
  creado_en               timestamptz not null default now(),
  unique (ci, ci_expedido)
);

-- La contraseña la administra Supabase Auth (auth.users)
create table usuarios (
  id                       uuid primary key references auth.users(id),
  id_persona               int not null unique references personas(id),
  id_rol                   smallint not null references roles(id),
  nombre_usuario           text not null unique check (nombre_usuario = lower(nombre_usuario)),
  activo                   boolean not null default true,
  debe_cambiar_contrasena  boolean not null default true,
  creado_por               uuid references usuarios(id),
  fecha_habilitacion       timestamptz not null default now(),
  ultimo_acceso            timestamptz
);

alter table unidades add column id_jefe uuid unique references usuarios(id);

-- ---------- CATALOGOS ----------
create table tipos_tramite (
  id      int generated always as identity primary key,
  nombre  text not null unique,
  activo  boolean not null default true
);

create table proveidos (
  id      int generated always as identity primary key,
  texto   text not null unique,
  activo  boolean not null default true
);

create table feriados (
  fecha        date primary key,
  descripcion  text not null
);

-- ---------- HOJAS DE RUTA ----------
create table correlativos (
  gestion        int primary key,
  ultimo_numero  int not null
);

create table hojas_ruta (
  id                     bigint generated always as identity primary key,
  correlativo            int not null,
  gestion                int not null,
  nro_tramite            text not null unique,
  id_tipo_tramite        int not null references tipos_tramite(id),
  fecha_ingreso          timestamptz not null default now(),
  cite                   text,
  referencia             text not null,
  procedencia            text,
  descripcion            text,
  observacion            text,
  categoria              text not null default 'rutinario'
                         check (categoria in ('urgente','prioritario','rutinario')),
  estado                 text not null default 'creada'
                         check (estado in ('creada','en_curso','en_pausa',
                                           'concluida','archivada','anulada')),
  remitente_nombre       text not null,
  remitente_cargo        text,
  remitente_dependencia  text,
  remitente_contacto     text,
  id_usuario_creador     uuid not null references usuarios(id),
  motivo_anulacion       text,
  unique (gestion, correlativo),
  check (estado <> 'anulada' or motivo_anulacion is not null)
);

create table derivaciones (
  id                  bigint generated always as identity primary key,
  id_hoja_ruta        bigint not null references hojas_ruta(id),
  nro_paso            int not null,
  tipo                text not null default 'interna' check (tipo in ('interna','externa')),
  id_usuario_origen   uuid not null references usuarios(id),
  id_unidad_origen    int not null references unidades(id),
  id_usuario_destino  uuid references usuarios(id),
  id_unidad_destino   int references unidades(id),
  destino_externo     text,
  id_proveido         int references proveidos(id),
  proveido            text not null,
  observacion         text,
  fojas               int check (fojas >= 0),
  nro_carpeta         text,
  plazo_dias          int check (plazo_dias between 1 and 365),
  fecha_envio         timestamptz not null default now(),
  limite_aceptacion   timestamptz,
  fecha_respuesta     timestamptz,          -- aceptacion o rechazo
  id_usuario_respuesta uuid references usuarios(id),
  limite_atencion     timestamptz,
  fecha_cierre        timestamptz,          -- atendida, retractada, concluida o retornada
  id_usuario_cierre   uuid references usuarios(id),
  estado              text not null default 'derivada'
                      check (estado in ('derivada','recibida','atendida','rechazada',
                                        'retractada','concluida','externa','retornada')),
  motivo_rechazo      text,
  motivo_retiro       text,
  id_usuario_retorno  uuid references usuarios(id),
  observacion_retorno text,
  unique (id_hoja_ruta, nro_paso),
  unique (id, id_hoja_ruta),
  check (
    (tipo = 'interna' and id_usuario_destino is not null and id_unidad_destino is not null
       and plazo_dias is not null and destino_externo is null)
    or (tipo = 'externa' and destino_externo is not null and id_usuario_destino is null
       and id_unidad_destino is null and plazo_dias is null)
  ),
  check (id_usuario_origen <> id_usuario_destino),
  check (estado <> 'rechazada' or coalesce(trim(motivo_rechazo), '') <> ''),
  check (estado <> 'retractada' or coalesce(trim(motivo_retiro), '') <> ''),
  check (estado <> 'retornada' or id_usuario_retorno is not null)
);

-- Original unico: una sola derivacion activa por hoja
create unique index una_derivacion_activa on derivaciones (id_hoja_ruta)
  where estado in ('derivada','recibida','externa');
create index derivaciones_bandeja on derivaciones (id_usuario_destino, estado);
create index derivaciones_enviadas on derivaciones (id_usuario_origen, estado);

create table documentos (
  id              bigint generated always as identity primary key,
  id_hoja_ruta    bigint not null references hojas_ruta(id),
  id_derivacion   bigint,
  clase           text not null check (clase in ('documento','respaldo')),
  nombre_archivo  text not null,
  ruta_archivo    text not null unique,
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

-- ---------- CONCLUSION Y ARCHIVO ----------
create table conclusiones (
  id                        bigint generated always as identity primary key,
  id_hoja_ruta              bigint not null references hojas_ruta(id),
  id_derivacion             bigint not null,
  id_usuario                uuid not null references usuarios(id),
  motivo                    text not null check (trim(motivo) <> ''),
  fecha                     timestamptz not null default now(),
  desconcluida_en           timestamptz,
  id_usuario_desconclusion  uuid references usuarios(id),
  motivo_desconclusion      text,
  unique (id, id_hoja_ruta),
  foreign key (id_derivacion, id_hoja_ruta) references derivaciones (id, id_hoja_ruta),
  check (
    (desconcluida_en is null and id_usuario_desconclusion is null and motivo_desconclusion is null)
    or (desconcluida_en is not null and id_usuario_desconclusion is not null
        and coalesce(trim(motivo_desconclusion), '') <> '')
  )
);
create unique index una_conclusion_vigente on conclusiones (id_hoja_ruta)
  where desconcluida_en is null;

create table archivo (
  id                    bigint generated always as identity primary key,
  id_hoja_ruta          bigint not null references hojas_ruta(id),
  id_conclusion         bigint not null unique,
  fojas                 int not null check (fojas > 0),
  id_usuario_archivista uuid not null references usuarios(id),
  fecha_archivo         timestamptz not null default now(),
  observacion           text,
  fecha_salida          timestamptz,
  foreign key (id_conclusion, id_hoja_ruta) references conclusiones (id, id_hoja_ruta)
);

-- ---------- DOCUMENTACION Y CONTROL ----------
create table material_apoyo (
  id            int generated always as identity primary key,
  seccion       text not null check (seccion in ('video','manual','documento')),
  nombre        text not null,
  version       text,
  tipo_archivo  text not null check (tipo_archivo in ('video','pdf','word')),
  ruta_archivo  text,
  enlace        text,
  tamano_bytes  int check (tamano_bytes > 0 and tamano_bytes <= 10485760),
  activo        boolean not null default true,
  subido_por    uuid not null references usuarios(id),
  fecha         timestamptz not null default now(),
  check (
    (seccion = 'video' and tipo_archivo = 'video' and enlace like 'https://%')
    or (seccion <> 'video' and tipo_archivo <> 'video'
        and ruta_archivo is not null and tamano_bytes is not null)
  )
);

create table auditoria (
  id           bigint generated always as identity primary key,
  fecha        timestamptz not null default now(),  -- fecha y hora
  id_usuario   uuid references usuarios(id),        -- quien lo hizo
  accion       text not null,
  tabla        text,
  id_registro  text,
  id_hoja_ruta bigint,
  detalle      jsonb,
  rol_bd       text not null default current_user
);
create index auditoria_hoja    on auditoria (id_hoja_ruta, fecha);
create index auditoria_usuario on auditoria (id_usuario, fecha);

-- ---------- USUARIO QUE REALIZA LA ACCION ----------
-- El backend lo indica en cada transaccion:
--   select set_config('app.usuario_id', '<uuid del usuario>', true);
create function usuario_actual() returns uuid
language sql stable as $$
  select nullif(current_setting('app.usuario_id', true), '')::uuid
$$;

create function usuario_obligatorio() returns uuid
language plpgsql stable set search_path = public as $$
declare u uuid := usuario_actual();
begin
  if u is null then
    raise exception 'No se indico el usuario que realiza la accion';
  end if;
  if not exists (select 1 from usuarios where id = u and activo) then
    raise exception 'El usuario que realiza la accion no esta habilitado';
  end if;
  return u;
end $$;

-- ---------- DIAS HABILES (lunes a viernes, sin feriados) ----------
create function es_dia_habil(d date) returns boolean
language sql stable set search_path = public as $$
  select extract(isodow from d) < 6
     and not exists (select 1 from feriados f where f.fecha = d)
$$;

create function sumar_dias_habiles(desde timestamptz, dias int) returns timestamptz
language plpgsql stable set search_path = public as $$
declare t timestamp := desde at time zone 'America/La_Paz';
begin
  if not es_dia_habil(t::date) then        -- empieza a contar el siguiente dia habil
    loop
      t := date_trunc('day', t) + interval '1 day';
      exit when es_dia_habil(t::date);
    end loop;
  end if;
  for i in 1..dias loop
    t := t + interval '1 day';
    while not es_dia_habil(t::date) loop
      t := t + interval '1 day';
    end loop;
  end loop;
  return t at time zone 'America/La_Paz';
end $$;

-- Segundos habiles entre dos momentos (para contador y atraso)
create function segundos_habiles(desde timestamptz, hasta timestamptz) returns bigint
language sql stable set search_path = public as $$
  with r as (select desde at time zone 'America/La_Paz' as a,
                    hasta at time zone 'America/La_Paz' as b)
  select coalesce(sum(extract(epoch from
           least(r.b, g.dia + interval '1 day') - greatest(r.a, g.dia))), 0)::bigint
  from r, generate_series(date_trunc('day', r.a), date_trunc('day', r.b),
                          interval '1 day') as g(dia)
  where r.b > r.a and es_dia_habil(g.dia::date)
$$;

-- ---------- AUTOMATIZACIONES ----------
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

create function unidad_de_usuario(u uuid) returns int
language sql stable set search_path = public as $$
  select c.id_unidad from usuarios us
  join personas p on p.id = us.id_persona
  join cargos c on c.id = p.id_cargo
  where us.id = u
$$;

create function preparar_derivacion() returns trigger
language plpgsql set search_path = public as $$
declare estado_hoja text;
begin
  new.id_usuario_origen := usuario_obligatorio();
  new.id_usuario_respuesta := null;
  new.id_usuario_cierre := null;
  new.id_usuario_retorno := null;
  select estado into estado_hoja from hojas_ruta where id = new.id_hoja_ruta for update;
  if estado_hoja in ('concluida','archivada','anulada') then
    raise exception 'La hoja de ruta esta % y no se puede derivar', estado_hoja;
  end if;
  new.id_unidad_origen := unidad_de_usuario(new.id_usuario_origen);

  if new.tipo = 'externa' then
    if not exists (select 1 from unidades where id = new.id_unidad_origen and puede_iniciar) then
      raise exception 'Solo Despacho puede realizar derivaciones externas';
    end if;
    new.estado := 'externa';
    new.limite_aceptacion := null;
  else
    if not exists (select 1 from usuarios where id = new.id_usuario_destino and activo) then
      raise exception 'El destinatario no esta habilitado';
    end if;
    new.id_unidad_destino := unidad_de_usuario(new.id_usuario_destino);
    new.estado := 'derivada';
    new.limite_aceptacion := sumar_dias_habiles(now(), new.plazo_dias);
  end if;

  select coalesce(max(nro_paso), 0) + 1 into new.nro_paso
  from derivaciones where id_hoja_ruta = new.id_hoja_ruta;
  new.fecha_envio := now();
  new.fecha_respuesta := null;
  new.limite_atencion := null;
  new.fecha_cierre := null;
  return new;
end $$;
create trigger derivacion_nueva before insert on derivaciones
for each row execute function preparar_derivacion();

create function controlar_derivacion() returns trigger
language plpgsql set search_path = public as $$
declare u uuid := usuario_obligatorio();
begin
  if (new.id_hoja_ruta, new.nro_paso, new.tipo, new.id_usuario_origen, new.id_usuario_destino,
      new.plazo_dias, new.fecha_envio, new.limite_aceptacion, new.proveido)
     is distinct from
     (old.id_hoja_ruta, old.nro_paso, old.tipo, old.id_usuario_origen, old.id_usuario_destino,
      old.plazo_dias, old.fecha_envio, old.limite_aceptacion, old.proveido) then
    raise exception 'Los datos de envio de una derivacion no se modifican';
  end if;

  -- las fechas solo las pone el sistema
  new.fecha_respuesta := old.fecha_respuesta;
  new.limite_atencion := old.limite_atencion;
  new.fecha_cierre    := old.fecha_cierre;
  new.id_usuario_respuesta := old.id_usuario_respuesta;
  new.id_usuario_cierre    := old.id_usuario_cierre;
  new.id_usuario_retorno   := old.id_usuario_retorno;
  if new.estado = old.estado then
    return new;
  end if;

  if old.estado = 'derivada' and new.estado = 'recibida' then
    new.fecha_respuesta := now();
    new.id_usuario_respuesta := u;
    new.limite_atencion := sumar_dias_habiles(now(), new.plazo_dias);
  elsif old.estado = 'derivada' and new.estado = 'rechazada' then
    new.fecha_respuesta := now();
    new.id_usuario_respuesta := u;
    new.fecha_cierre := now();
    new.id_usuario_cierre := u;
  elsif (old.estado = 'derivada' and new.estado = 'retractada')
     or (old.estado = 'recibida' and new.estado in ('atendida','concluida'))
     or (old.estado = 'externa'  and new.estado = 'retornada') then
    new.fecha_cierre := now();
    new.id_usuario_cierre := u;
    if new.estado = 'retornada' then
      new.id_usuario_retorno := u;
    end if;
  elsif old.estado = 'atendida' and new.estado = 'recibida' then
    new.fecha_cierre := null;      -- la hoja vuelve por rechazo o retiro del envio
    new.id_usuario_cierre := null;
  else
    raise exception 'Cambio de estado no permitido: % -> %', old.estado, new.estado;
  end if;
  return new;
end $$;
create trigger derivacion_cambio before update on derivaciones
for each row execute function controlar_derivacion();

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

create function no_deshabilitar_con_pendientes() returns trigger
language plpgsql set search_path = public as $$
declare n int;
begin
  if old.activo and not new.activo then
    select count(*) into n from derivaciones
    where id_usuario_destino = new.id and estado in ('derivada','recibida');
    if n > 0 then
      raise exception 'No se puede deshabilitar: tiene % hoja(s) pendiente(s)', n;
    end if;
  end if;
  return new;
end $$;
create trigger usuario_deshabilitar before update on usuarios
for each row execute function no_deshabilitar_con_pendientes();

-- El usuario y la hora los pone la base de datos, no se pueden falsificar
create function sellar_accion() returns trigger
language plpgsql set search_path = public as $$
begin
  if tg_table_name = 'hojas_ruta' then
    if tg_op = 'INSERT' then new.id_usuario_creador := usuario_obligatorio();
    else perform usuario_obligatorio(); new.id_usuario_creador := old.id_usuario_creador;
    end if;
  elsif tg_table_name = 'documentos' then
    new.subido_por := usuario_obligatorio(); new.subido_en := now();
  elsif tg_table_name = 'conclusiones' then
    if tg_op = 'INSERT' then
      new.id_usuario := usuario_obligatorio(); new.fecha := now();
    else
      if old.desconcluida_en is not null then
        raise exception 'Esta conclusion ya fue desconcluida';
      end if;
      new.id_usuario := old.id_usuario; new.fecha := old.fecha; new.motivo := old.motivo;
      new.id_usuario_desconclusion := usuario_obligatorio(); new.desconcluida_en := now();
    end if;
  elsif tg_table_name = 'archivo' then
    if tg_op = 'INSERT' then
      new.id_usuario_archivista := usuario_obligatorio();
      new.fecha_archivo := now(); new.fecha_salida := null;
    else
      perform usuario_obligatorio();
      new.id_usuario_archivista := old.id_usuario_archivista;
      new.fecha_archivo := old.fecha_archivo;
      if new.fecha_salida is distinct from old.fecha_salida then new.fecha_salida := now(); end if;
    end if;
  elsif tg_table_name = 'material_apoyo' then
    if tg_op = 'INSERT' then new.subido_por := usuario_obligatorio(); new.fecha := now(); end if;
  elsif tg_table_name = 'usuarios' then
    if tg_op = 'INSERT' then new.creado_por := usuario_actual(); new.fecha_habilitacion := now(); end if;
  end if;
  return new;
end $$;
create trigger sello before insert or update on hojas_ruta     for each row execute function sellar_accion();
create trigger sello before insert           on documentos     for each row execute function sellar_accion();
create trigger sello before insert or update on conclusiones   for each row execute function sellar_accion();
create trigger sello before insert or update on archivo        for each row execute function sellar_accion();
create trigger sello before insert           on material_apoyo for each row execute function sellar_accion();
create trigger sello before insert           on usuarios       for each row execute function sellar_accion();

-- ---------- REGISTRO DE TODAS LAS ACCIONES ----------
create function auditar() returns trigger
language plpgsql set search_path = public as $$
declare
  n       jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
  o       jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  r       jsonb := coalesce(n, o);
  cambios jsonb;
  v_accion text := case tg_op when 'INSERT' then 'crear'
                              when 'UPDATE' then 'modificar' else 'eliminar' end;
  v_hoja  bigint;
begin
  if tg_op = 'UPDATE' then
    select jsonb_object_agg(k, jsonb_build_object('antes', o -> k, 'despues', n -> k))
      into cambios
    from jsonb_object_keys(n) k
    where n -> k is distinct from o -> k;
    if cambios is null then return null; end if;
  end if;

  if tg_table_name = 'hojas_ruta' then
    v_hoja := (r ->> 'id')::bigint;
    if tg_op = 'INSERT' then v_accion := 'crear hoja de ruta';
    elsif cambios ? 'estado' then v_accion := 'cambiar estado de hoja: ' || (n ->> 'estado');
    else v_accion := 'modificar hoja de ruta';
    end if;
  else
    v_hoja := (r ->> 'id_hoja_ruta')::bigint;
  end if;

  if tg_table_name = 'derivaciones' then
    if tg_op = 'INSERT' then
      v_accion := case when n ->> 'tipo' = 'externa' then 'enviar a instancia externa' else 'derivar' end;
    elsif cambios ? 'estado' then
      v_accion := case
        when n ->> 'estado' = 'recibida' and o ->> 'estado' = 'derivada' then 'aceptar'
        when n ->> 'estado' = 'recibida'   then 'devolver al remitente'
        when n ->> 'estado' = 'rechazada'  then 'rechazar'
        when n ->> 'estado' = 'retractada' then 'retractar'
        when n ->> 'estado' = 'atendida'   then 'cerrar atencion'
        when n ->> 'estado' = 'concluida'  then 'cerrar por conclusion'
        when n ->> 'estado' = 'retornada'  then 'registrar retorno'
        else v_accion end;
    end if;
  elsif tg_table_name = 'documentos' then v_accion := 'subir archivo';
  elsif tg_table_name = 'conclusiones' then
    v_accion := case when tg_op = 'INSERT' then 'concluir' else 'desconcluir' end;
  elsif tg_table_name = 'archivo' then
    v_accion := case when tg_op = 'INSERT' then 'archivar'
                     when cambios ? 'fecha_salida' then 'sacar de archivo'
                     else 'modificar archivo' end;
  elsif tg_table_name = 'usuarios' and cambios ? 'activo' then
    v_accion := case when (n ->> 'activo')::boolean then 'habilitar usuario' else 'deshabilitar usuario' end;
  end if;

  insert into auditoria (id_usuario, accion, tabla, id_registro, id_hoja_ruta, detalle)
  values (usuario_actual(), v_accion, tg_table_name,
          coalesce(r ->> 'id', r ->> 'fecha'), v_hoja, coalesce(cambios, r));
  return null;
end $$;

-- Acciones que no cambian datos (inicio y cierre de sesion, descargas, impresiones)
create function registrar_accion(p_accion text, p_id_hoja bigint default null,
                                 p_detalle jsonb default null) returns void
language plpgsql set search_path = public as $$
begin
  insert into auditoria (id_usuario, accion, id_hoja_ruta, detalle)
  values (usuario_obligatorio(), p_accion, p_id_hoja, p_detalle);
end $$;

do $$
declare t text;
begin
  foreach t in array array['roles','unidades','cargos','personas','usuarios','tipos_tramite',
    'proveidos','feriados','hojas_ruta','derivaciones','documentos','conclusiones',
    'archivo','material_apoyo'] loop
    execute format('create trigger zz_auditar after insert or update or delete on %I
                    for each row execute function auditar()', t);
  end loop;
end $$;

-- ---------- NADA SE BORRA ----------
create function prohibir() returns trigger
language plpgsql as $$
begin
  raise exception 'Operacion no permitida (%) en la tabla %', tg_op, tg_table_name;
end $$;

do $$
declare t text;
begin
  foreach t in array array['usuarios','personas','hojas_ruta','derivaciones','documentos',
    'conclusiones','archivo','auditoria'] loop
    execute format('create trigger no_borrar before delete on %I
                    for each row execute function prohibir()', t);
    execute format('create trigger no_vaciar before truncate on %I
                    for each statement execute function prohibir()', t);
  end loop;
end $$;
create trigger no_modificar before update on auditoria  for each row execute function prohibir();
create trigger no_modificar before update on documentos for each row execute function prohibir();

create function fechar_auditoria() returns trigger
language plpgsql as $$
begin
  new.fecha := now();
  return new;
end $$;
create trigger fecha_sistema before insert on auditoria
for each row execute function fechar_auditoria();

-- Historial legible: fecha, hora, usuario y accion
create view v_historial with (security_invoker = true) as
select a.id,
       to_char(a.fecha at time zone 'America/La_Paz', 'DD/MM/YYYY') as fecha,
       to_char(a.fecha at time zone 'America/La_Paz', 'HH24:MI:SS') as hora,
       a.fecha as fecha_hora,
       a.id_usuario, u.nombre_usuario,
       p.nombres || ' ' || p.apellidos as nombre_completo,
       c.nombre as cargo, un.nombre as unidad,
       a.accion, a.tabla, a.id_registro, a.id_hoja_ruta, h.nro_tramite, a.detalle
from auditoria a
left join usuarios u    on u.id = a.id_usuario
left join personas p    on p.id = u.id_persona
left join cargos c      on c.id = p.id_cargo
left join unidades un   on un.id = c.id_unidad
left join hojas_ruta h  on h.id = a.id_hoja_ruta;

-- ---------- INFORME DE INCUMPLIMIENTOS ----------
create view v_incumplimientos with (security_invoker = true) as
select h.nro_tramite, d.id as id_derivacion, d.nro_paso, d.estado,
       d.id_usuario_origen, d.id_usuario_destino, d.id_unidad_destino,
       d.fecha_envio, d.limite_aceptacion, d.fecha_respuesta,
       d.limite_atencion, d.fecha_cierre,
       segundos_habiles(d.limite_aceptacion,
         coalesce(d.fecha_respuesta, d.fecha_cierre, now())) as atraso_aceptacion_seg,
       case when d.limite_atencion is null then 0
            else segundos_habiles(d.limite_atencion, coalesce(d.fecha_cierre, now()))
       end as atraso_atencion_seg
from derivaciones d
join hojas_ruta h on h.id = d.id_hoja_ruta
where d.tipo = 'interna'
  and (coalesce(d.fecha_respuesta, d.fecha_cierre, now()) > d.limite_aceptacion
       or coalesce(d.fecha_cierre, now()) > d.limite_atencion);

-- ---------- DATOS INICIALES ----------
insert into roles (nombre, descripcion) values
  ('Administrador',  'Gestiona usuarios, areas y catalogos'),
  ('Despacho',       'Crea hojas de ruta y deriva a las unidades y a la Central'),
  ('Jefe de unidad', 'Deriva, concluye y administra a sus tecnicos'),
  ('Tecnico',        'Deriva solo dentro de su unidad');

insert into unidades (nombre, puede_iniciar, participa_ruta) values
  ('Despacho', true, true),
  ('Asesoría Jurídica (Contrataciones)', false, true),
  ('Finanzas y Administración', false, true),
  ('Infraestructura Pública', false, true),
  ('Desarrollo Humano', false, true);

insert into unidades (nombre, id_unidad_padre, es_archivo)
select v.nombre, u.id, v.es_archivo
from (values
  ('Áreas Verdes', 'Infraestructura Pública', false),
  ('Transporte y Electricidad', 'Infraestructura Pública', false),
  ('Archivo', 'Finanzas y Administración', true),
  ('Caja', 'Finanzas y Administración', false)
) as v(nombre, padre, es_archivo)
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

insert into tipos_tramite (nombre) values
  ('Registro Catastro'),
  ('Registro Planillas'),
  ('Registro Mejoramiento de Luminarias'),
  ('Registro Preventivos'),
  ('Registro Plano de Construcción'),
  ('Registro Línea y Nivel'),
  ('Registro Común');

insert into proveidos (texto) values
  ('Para su gentil atención'),
  ('Para su cumplimiento'),
  ('Para su atención y fines consiguientes'),
  ('Para su consideración'),
  ('Para su consideración y fines consiguientes'),
  ('Para su conocimiento'),
  ('Para su conocimiento y fines consiguientes'),
  ('Para su atención y posterior remisión a la Fiscalía'),
  ('Para su programación en agenda de la Banda de Música'),
  ('Respuesta en el día, urgente'),
  ('Para su atención, proceda a la notificación respectiva según procedimiento administrativo'),
  ('Para su atención, procédase según normativa vigente y procedimiento administrativo');

-- ---------- SEGURIDAD: el navegador no accede a las tablas ----------
do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table %I enable row level security', t);
    execute format('revoke all on table %I from anon, authenticated', t);
  end loop;
end $$;
revoke all on v_incumplimientos, v_historial from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;

commit;
