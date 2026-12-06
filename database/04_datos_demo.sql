-- =====================================================================
-- DATOS DE DEMOSTRACION (ficticios) - Sistema de correspondencia SADM-6
-- =====================================================================
-- Carga: 12 usuarios ficticios (estructura de unidades y cargos del
-- organigrama), 9 hojas de ruta en distintos estados y alarmas de plazo
-- en rojo, amarillo y verde.
--
-- USAR SOLO EN UN PROYECTO DE SUPABASE DE PRUEBAS O DEMOSTRACION (la base no
-- permite borrar datos; no se debe mezclar con datos reales de la Subalcaldia).
-- Si la unidad ya tiene jefe, se respeta y el usuario demo queda con rol de jefe.
--
-- Antes: haber ejecutado 01_esquema_v2.sql y 03_envio_a_archivo.sql
-- (no hace falta 02_primer_administrador.sql: este script crea admin.demo).
--
-- Como ejecutarlo: Supabase > SQL Editor > pegar todo > Run.
-- ANTES de ejecutar, cambiar PONER_CLAVE_DEMO (unas lineas mas abajo) por
-- una contrasena propia de 8 o mas caracteres, con letras y numeros.
-- Todos los usuarios demo usan esa misma contrasena. No subir a GitHub el
-- script con la contrasena escrita.
--
-- Usuarios (se ingresa solo con el nombre de usuario):
--   admin.demo, despacho.demo, jefe.juridica.demo, jefe.finanzas.demo,
--   jefe.infra.demo, jefe.humano.demo, tec.verdes.demo,
--   tec.transporte.demo, archivista.demo
-- Para ver las alarmas: ingresar como  jefe.infra.demo
-- =====================================================================
begin;

-- ---------- 1. USUARIOS FICTICIOS ----------
do $$
declare
  v_clave   text := 'PONER_CLAVE_DEMO';      -- <<< CAMBIAR AQUI
  r         record;
  v_id      uuid;
  v_cargo   int;
  v_persona int;
begin
  if v_clave = 'PONER_CLAVE_DEMO' then
    raise exception 'Cambie PONER_CLAVE_DEMO por una contrasena propia (8 o mas caracteres, con letras y numeros)';
  end if;
  if length(v_clave) < 8 or v_clave !~ '[A-Za-z]' or v_clave !~ '[0-9]' then
    raise exception 'La contrasena debe tener 8 o mas caracteres, con letras y numeros';
  end if;
  if to_regclass('public.envios_archivo') is null then
    raise exception 'Falta ejecutar antes 03_envio_a_archivo.sql';
  end if;
  if exists (select 1 from usuarios where nombre_usuario like '%.demo') then
    raise exception 'Los datos de demostracion ya estan cargados';
  end if;

  insert into cargos (nombre, id_unidad)
  select 'Administrador del Sistema', id from unidades where nombre = 'Despacho'
  on conflict (nombre, id_unidad) do nothing;

  for r in
    select * from (values
      ('admin.demo',          'Administrador', 'Administrador del Sistema',          'Despacho',                           'Alberto', 'Demo Administrador', '9000000', 'M'),
      ('despacho.demo',       'Despacho',      'Secretaria(o) de Despacho',          'Despacho',                           'Carla',   'Demo Quispe',        '9000001', 'F'),
      ('jefe.juridica.demo',  'Jefe de unidad','Jefe de Unidad',                     'Asesoría Jurídica (Contrataciones)', 'Luis',    'Demo Mamani',        '9000002', 'M'),
      ('jefe.finanzas.demo',  'Jefe de unidad','Jefe de Unidad',                     'Finanzas y Administración',          'Rosa',    'Demo Condori',       '9000003', 'F'),
      ('jefe.infra.demo',     'Jefe de unidad','Jefe de Unidad',                     'Infraestructura Pública',            'Mario',   'Demo Flores',        '9000004', 'M'),
      ('jefe.humano.demo',    'Jefe de unidad','Jefe de Unidad',                     'Desarrollo Humano',                  'Elena',   'Demo Huanca',        '9000005', 'F'),
      ('tec.verdes.demo',     'Tecnico',       'Responsable de Áreas Verdes',        'Áreas Verdes',                       'Pedro',   'Demo Choque',        '9000006', 'M'),
      ('tec.transporte.demo', 'Tecnico',       'Responsable de Transporte y Electricidad', 'Transporte y Electricidad',    'Jaime',   'Demo Apaza',         '9000007', 'M'),
      ('archivista.demo',     'Tecnico',       'Archivista',                         'Archivo',                            'Silvia',  'Demo Limachi',       '9000008', 'F')
    ) as t(usuario, rol, cargo, unidad, nombres, apellidos, ci, sexo)
  loop
    v_id := gen_random_uuid();

    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                            raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
                            confirmation_token, recovery_token, email_change_token_new, email_change,
                            email_change_token_current, phone_change, phone_change_token, reauthentication_token)
    values ('00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated',
            r.usuario || '@sadm6.local', extensions.crypt(v_clave, extensions.gen_salt('bf')), now(),
            '{"provider":"email","providers":["email"]}', '{}', now(), now(),
            '', '', '', '', '', '', '', '');

    insert into auth.identities (id, user_id, identity_data, provider, provider_id,
                                 last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), v_id,
            jsonb_build_object('sub', v_id::text, 'email', r.usuario || '@sadm6.local',
                               'email_verified', true, 'phone_verified', false),
            'email', v_id::text, now(), now(), now());

    select c.id into v_cargo
    from cargos c join unidades u on u.id = c.id_unidad
    where c.nombre = r.cargo and u.nombre = r.unidad;
    if v_cargo is null then
      raise exception 'No existe el cargo "%" en la unidad "%"', r.cargo, r.unidad;
    end if;

    insert into personas (nombres, apellidos, ci, ci_expedido, sexo, id_cargo)
    values (r.nombres, r.apellidos, r.ci, 'LP', r.sexo, v_cargo)
    returning id into v_persona;

    insert into usuarios (id, id_persona, id_rol, nombre_usuario, debe_cambiar_contrasena)
    select v_id, v_persona, ro.id, r.usuario, false from roles ro where ro.nombre = r.rol;

    if r.rol = 'Jefe de unidad' then
      -- si la unidad ya tiene jefe (de sus pruebas), se deja como esta: el usuario demo igual tiene rol de jefe
      update unidades set id_jefe = v_id where nombre = r.unidad and id_jefe is null;
    end if;
  end loop;
end $$;

-- ---------- 2. FUNCIONES AUXILIARES (temporales) ----------
create function pg_temp.usr(p_nombre text) returns uuid language sql as $$
  select id from usuarios where nombre_usuario = p_nombre
$$;

create function pg_temp.actuar(p_nombre text) returns void language plpgsql as $$
begin
  perform set_config('app.usuario_id', pg_temp.usr(p_nombre)::text, true);
end $$;

create function pg_temp.nueva_hoja(p_usuario text, p_tipo text, p_ref text, p_remitente text,
                                   p_dependencia text, p_categoria text) returns bigint
language plpgsql as $$
declare h bigint;
begin
  perform pg_temp.actuar(p_usuario);
  insert into hojas_ruta (id_tipo_tramite, referencia, categoria, remitente_nombre,
                          remitente_dependencia, procedencia)
  select t.id, p_ref, p_categoria, p_remitente, p_dependencia, p_dependencia
  from tipos_tramite t where t.nombre = p_tipo
  returning id into h;
  if h is null then raise exception 'No existe el tipo de tramite %', p_tipo; end if;
  return h;
end $$;

create function pg_temp.derivar(p_origen text, p_hoja bigint, p_destino text, p_plazo int,
                                p_proveido text, p_externo text default null) returns bigint
language plpgsql as $$
declare d bigint; n int;
begin
  perform pg_temp.actuar(p_origen);
  -- quien deriva una hoja que tiene recibida, cierra su paso
  update derivaciones set estado = 'atendida'
   where id_hoja_ruta = p_hoja and estado = 'recibida'
     and id_usuario_destino = pg_temp.usr(p_origen);
  if p_externo is null then
    insert into derivaciones (id_hoja_ruta, tipo, id_usuario_destino, proveido, plazo_dias, fojas)
    values (p_hoja, 'interna', pg_temp.usr(p_destino), p_proveido, p_plazo, 1)
    returning id, nro_paso into d, n;
  else
    insert into derivaciones (id_hoja_ruta, tipo, destino_externo, proveido, fojas)
    values (p_hoja, 'externa', p_externo, p_proveido, 1)
    returning id, nro_paso into d, n;
  end if;
  insert into documentos (id_hoja_ruta, id_derivacion, clase, nombre_archivo, ruta_archivo,
                          tipo_mime, tamano_bytes)
  values (p_hoja, d, 'respaldo', 'Foto paso ' || n,
          'demo/respaldo-' || p_hoja || '-' || n || '.jpg', 'image/jpeg', 100000);
  update hojas_ruta set estado = case when p_externo is null then 'en_curso' else 'en_pausa' end
   where id = p_hoja;
  return d;
end $$;

create function pg_temp.aceptar(p_usuario text, p_deriv bigint) returns void language plpgsql as $$
begin
  perform pg_temp.actuar(p_usuario);
  update derivaciones set estado = 'recibida' where id = p_deriv and estado = 'derivada';
end $$;

create function pg_temp.concluir(p_usuario text, p_hoja bigint, p_deriv bigint, p_motivo text)
returns bigint language plpgsql as $$
declare c bigint;
begin
  perform pg_temp.actuar(p_usuario);
  update derivaciones set estado = 'concluida' where id = p_deriv and estado = 'recibida';
  insert into conclusiones (id_hoja_ruta, id_derivacion, motivo)
  values (p_hoja, p_deriv, p_motivo) returning id into c;
  update hojas_ruta set estado = 'concluida' where id = p_hoja;
  return c;
end $$;

create function pg_temp.archivar(p_hoja bigint, p_conclusion bigint, p_fojas int)
returns void language plpgsql as $$
begin
  perform pg_temp.actuar('despacho.demo');
  insert into envios_archivo (id_hoja_ruta, id_conclusion) values (p_hoja, p_conclusion);
  perform pg_temp.actuar('archivista.demo');
  insert into archivo (id_hoja_ruta, id_conclusion, fojas, observacion)
  values (p_hoja, p_conclusion, p_fojas, 'Archivado (ejemplo)');
  update hojas_ruta set estado = 'archivada' where id = p_hoja;
end $$;

create function pg_temp.atrasar(p_hoja bigint, p_dias int) returns void language plpgsql as $$
declare iv interval := make_interval(days => p_dias);
begin
  perform pg_temp.actuar('despacho.demo');
  update derivaciones set
    fecha_envio       = fecha_envio - iv,
    limite_aceptacion = limite_aceptacion - iv,
    fecha_respuesta   = fecha_respuesta - iv,
    limite_atencion   = limite_atencion - iv,
    fecha_cierre      = fecha_cierre - iv
  where id_hoja_ruta = p_hoja;
  update hojas_ruta set fecha_ingreso = fecha_ingreso - iv where id = p_hoja;
end $$;

-- ---------- 3. HOJAS DE RUTA ----------
create temp table ids (clave text primary key, id bigint) on commit drop;

do $$
declare h bigint; d bigint; d2 bigint; c bigint;
begin
  -- A: vencida en aceptacion (rojo). Todas las A, B y C van al jefe de Infraestructura
  h := pg_temp.nueva_hoja('despacho.demo', 'Registro Catastro',
        'Solicitud de certificación catastral (ejemplo)', 'Vecino de ejemplo', 'Zona Villa Ejemplo', 'urgente');
  d := pg_temp.derivar('despacho.demo', h, 'jefe.infra.demo', 3, 'Para su gentil atención');
  insert into ids values ('A', h), ('A_d', d);

  -- B: por vencer (amarillo)
  h := pg_temp.nueva_hoja('despacho.demo', 'Registro Mejoramiento de Luminarias',
        'Solicitud de mantenimiento de luminarias (ejemplo)', 'Junta vecinal de ejemplo', 'Zona Alto Ejemplo', 'prioritario');
  d := pg_temp.derivar('despacho.demo', h, 'jefe.infra.demo', 4, 'Para su atención y fines consiguientes');
  insert into ids values ('B', h), ('B_d', d);

  -- C: a tiempo (verde)
  h := pg_temp.nueva_hoja('despacho.demo', 'Registro Plano de Construcción',
        'Aprobación de plano de construcción (ejemplo)', 'Constructora de ejemplo S.R.L.', 'Empresa de ejemplo', 'rutinario');
  d := pg_temp.derivar('despacho.demo', h, 'jefe.infra.demo', 5, 'Para su consideración');
  insert into ids values ('C', h), ('C_d', d);

  -- D: aceptada por Finanzas y con la atencion vencida (rojo en "atender")
  h := pg_temp.nueva_hoja('despacho.demo', 'Registro Planillas',
        'Pago de planilla de avance de obra (ejemplo)', 'Empresa de ejemplo S.A.', 'Empresa de ejemplo', 'prioritario');
  d := pg_temp.derivar('despacho.demo', h, 'jefe.finanzas.demo', 3, 'Para su cumplimiento');
  perform pg_temp.aceptar('jefe.finanzas.demo', d);
  insert into ids values ('D', h);

  -- E: el jefe de Infraestructura la acepta y la deriva a un tecnico (pendiente en el tecnico)
  h := pg_temp.nueva_hoja('despacho.demo', 'Registro Línea y Nivel',
        'Solicitud de línea y nivel (ejemplo)', 'Vecino de ejemplo', 'Zona Villa Ejemplo', 'rutinario');
  d := pg_temp.derivar('despacho.demo', h, 'jefe.infra.demo', 5, 'Para su atención y fines consiguientes');
  perform pg_temp.aceptar('jefe.infra.demo', d);
  d2 := pg_temp.derivar('jefe.infra.demo', h, 'tec.verdes.demo', 3, 'Para su gentil atención');
  insert into ids values ('E', h);

  -- F: concluida por el jefe de Desarrollo Humano, por verificar en Despacho
  h := pg_temp.nueva_hoja('despacho.demo', 'Registro Común',
        'Solicitud de apoyo a actividad comunitaria (ejemplo)', 'Colegio de ejemplo', 'Unidad educativa de ejemplo', 'rutinario');
  d := pg_temp.derivar('despacho.demo', h, 'jefe.humano.demo', 4, 'Para su conocimiento y fines consiguientes');
  perform pg_temp.aceptar('jefe.humano.demo', d);
  c := pg_temp.concluir('jefe.humano.demo', h, d, 'Se atendió la solicitud de ejemplo');
  insert into ids values ('F', h);

  -- G: recorrido completo: concluida, enviada a Archivo y archivada
  h := pg_temp.nueva_hoja('despacho.demo', 'Registro Preventivos',
        'Solicitud de pago de preventivo (ejemplo)', 'Asociación de comerciantes de ejemplo', 'Asociación de ejemplo', 'rutinario');
  d := pg_temp.derivar('despacho.demo', h, 'jefe.finanzas.demo', 3, 'Para su cumplimiento');
  perform pg_temp.aceptar('jefe.finanzas.demo', d);
  c := pg_temp.concluir('jefe.finanzas.demo', h, d, 'Trámite atendido (ejemplo)');
  perform pg_temp.archivar(h, c, 6);
  insert into ids values ('G', h);

  -- H: hoja nueva, todavia en Despacho
  h := pg_temp.nueva_hoja('despacho.demo', 'Registro Común',
        'Consulta general (ejemplo)', 'Vecino de ejemplo', 'Zona Villa Ejemplo', 'rutinario');
  insert into ids values ('H', h);

  -- I: enviada a una instancia externa (en pausa)
  h := pg_temp.nueva_hoja('despacho.demo', 'Registro Común',
        'Oficio dirigido a la Alcaldía (ejemplo)', 'Dirección de ejemplo', 'Subalcaldía (ejemplo)', 'prioritario');
  d := pg_temp.derivar('despacho.demo', h, null, null, 'Para su consideración',
                       'Alcaldía Municipal de El Alto (Central)');
  insert into ids values ('I', h);
end $$;

-- ---------- 4. FECHAS: la base pone la hora real, se adelantan para la demostracion ----------
set constraints all immediate;   -- comprueba ahora que cada derivacion tiene su foto de respaldo
alter table derivaciones disable trigger derivacion_cambio;
alter table hojas_ruta   disable trigger hoja_protegida;

select pg_temp.atrasar((select id from ids where clave = 'A'), 7);    -- vencida
select pg_temp.atrasar((select id from ids where clave = 'D'), 10);   -- atencion vencida
select pg_temp.atrasar((select id from ids where clave = 'F'), 3);
select pg_temp.atrasar((select id from ids where clave = 'G'), 6);
select pg_temp.atrasar((select id from ids where clave = 'I'), 2);

-- B: queda menos de un dia habil (amarillo, porque su plazo es de 4 dias)
update derivaciones
   set limite_aceptacion = sumar_dias_habiles(now(), 1) - interval '8 hours'
 where id = (select id from ids where clave = 'B_d');

alter table derivaciones enable trigger derivacion_cambio;
alter table hojas_ruta   enable trigger hoja_protegida;

commit;

-- ---------- RESULTADO ----------
select 'Datos de demostracion cargados' as resultado,
       (select count(*) from usuarios where nombre_usuario like '%.demo') as usuarios_demo,
       (select count(*) from hojas_ruta) as hojas_de_ruta,
       (select count(*) from derivaciones) as derivaciones;
