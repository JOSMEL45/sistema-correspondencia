-- =====================================================
-- Envío a Archivo: Despacho verifica la hoja concluida y la envía al Archivista
-- Ejecutar UNA sola vez en Supabase: SQL Editor > pegar todo > Run
-- =====================================================
begin;

create table envios_archivo (
  id             bigint generated always as identity primary key,
  id_hoja_ruta   bigint not null references hojas_ruta(id),
  id_conclusion  bigint not null unique,
  id_usuario     uuid not null references usuarios(id),
  fecha          timestamptz not null default now(),
  foreign key (id_conclusion, id_hoja_ruta) references conclusiones (id, id_hoja_ruta)
);

-- El usuario y la hora los pone la base de datos
create function sellar_envio_archivo() returns trigger
language plpgsql set search_path = public as $$
begin
  new.id_usuario := usuario_obligatorio();
  new.fecha := now();
  return new;
end $$;
create trigger sello before insert on envios_archivo
for each row execute function sellar_envio_archivo();

-- Queda en la auditoría y no se modifica ni se borra
create trigger zz_auditar after insert or update or delete on envios_archivo
for each row execute function auditar();
create trigger no_borrar before delete on envios_archivo
for each row execute function prohibir();
create trigger no_vaciar before truncate on envios_archivo
for each statement execute function prohibir();
create trigger no_modificar before update on envios_archivo
for each row execute function prohibir();

-- El navegador no accede a la tabla (solo el backend)
alter table envios_archivo enable row level security;
revoke all on table envios_archivo from anon, authenticated;
revoke execute on function sellar_envio_archivo() from public, anon, authenticated;

commit;

select 'Tabla envios_archivo creada correctamente' as resultado;
