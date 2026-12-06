-- Primer Administrador del sistema (ejecutar una sola vez)
-- Antes: crear en Authentication > Users el usuario admin@sadm6.local
-- Cambiar PONER_CI por el numero de carnet
do $$
declare
  v_ci      text := 'PONER_CI';
  v_auth    uuid;
  v_cargo   int;
  v_persona int;
begin
  if v_ci = 'PONER_CI' then
    raise exception 'Falta reemplazar PONER_CI por el numero de carnet';
  end if;
  select id into v_auth from auth.users where email = 'admin@sadm6.local';
  if v_auth is null then
    raise exception 'Primero cree admin@sadm6.local en Authentication > Users';
  end if;

  insert into cargos (nombre, id_unidad)
  select 'Administrador del Sistema', id from unidades where nombre = 'Despacho'
  returning id into v_cargo;

  insert into personas (nombres, apellidos, ci, ci_expedido, id_cargo)
  values ('Josmel Aldo', 'Yañez Trujillo', v_ci, 'LP', v_cargo)
  returning id into v_persona;

  insert into usuarios (id, id_persona, id_rol, nombre_usuario, debe_cambiar_contrasena)
  select v_auth, v_persona, id, 'admin', false from roles where nombre = 'Administrador';
end $$;

select u.nombre_usuario, p.nombres, p.apellidos, r.nombre as rol, u.activo
from usuarios u
join personas p on p.id = u.id_persona
join roles r    on r.id = u.id_rol;
