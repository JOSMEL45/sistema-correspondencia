-- =====================================================
-- SOLO PARA DEMOSTRACION (capturas del prototipo)
-- Pone a las 3 derivaciones pendientes mas recientes en:
--   1.a (la mas antigua)  -> VENCIDA   (rojo)
--   2.a                   -> POR VENCER (amarillo)
--   3.a (la mas reciente) -> A TIEMPO  (verde, no se toca)
-- Ejecutar en Supabase > SQL Editor, DESPUES de derivar 3 hojas de ruta
-- con plazo de 4 dias y sin que el destinatario las acepte.
-- No usar en un proyecto con datos reales.
-- =====================================================
begin;

alter table derivaciones disable trigger derivacion_cambio;

with ult as (
  select id, estado, row_number() over (order by id) as n
  from (
    select id, estado
    from derivaciones
    where tipo = 'interna' and estado in ('derivada', 'recibida')
    order by id desc
    limit 3
  ) x
)
update derivaciones d set
  plazo_dias = case when ult.n = 2 then 4 else d.plazo_dias end,
  limite_aceptacion = case
    when ult.estado = 'derivada' and ult.n = 1 then now() - interval '5 days'
    when ult.estado = 'derivada' and ult.n = 2 then sumar_dias_habiles(now(), 1) - interval '8 hours'
    else d.limite_aceptacion end,
  limite_atencion = case
    when ult.estado = 'recibida' and ult.n = 1 then now() - interval '5 days'
    when ult.estado = 'recibida' and ult.n = 2 then sumar_dias_habiles(now(), 1) - interval '8 hours'
    else d.limite_atencion end
from ult
where ult.id = d.id;

alter table derivaciones enable trigger derivacion_cambio;

commit;

-- Comprobar: deben verse las 3 derivaciones con sus nuevos limites
select h.nro_tramite, d.estado, d.plazo_dias, d.limite_aceptacion, d.limite_atencion
from derivaciones d
join hojas_ruta h on h.id = d.id_hoja_ruta
where d.estado in ('derivada', 'recibida')
order by d.id desc
limit 3;
