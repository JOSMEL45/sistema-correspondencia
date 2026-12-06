// Repositorio: plazos por vencer o vencidos
import { pool } from '../../config/database';

const PERSONA = (columna: string) => `
  (select jsonb_build_object('nombre', xp.nombres || ' ' || xp.apellidos, 'cargo', xc.nombre,
                             'unidad', xn.nombre, 'celular', xp.celular)
     from usuarios xu
     join personas xp on xp.id = xu.id_persona
     join cargos xc   on xc.id = xp.id_cargo
     join unidades xn on xn.id = xc.id_unidad
    where xu.id = ${columna})`;

// Pasos pendientes que le interesan a la persona: los suyos, los que envió y,
// si es jefe, los de su equipo. Solo derivaciones internas (las externas no tienen plazo).
export async function pasosPendientes(idUsuario: string, unidadesEquipo: number[]) {
  const { rows } = await pool.query(
    `select d.id,
            d.id_hoja_ruta as "idHoja",
            h.nro_tramite  as "nroTramite",
            h.referencia,
            h.categoria,
            d.estado,
            d.plazo_dias   as "plazoDias",
            l.limite,
            segundos_habiles(now(), l.limite) as "segundosRestantes",
            segundos_habiles(l.limite, now()) as "segundosAtraso",
            case
              when d.id_usuario_destino = $1 then 'mias'
              when d.id_usuario_origen = $1  then 'enviadas'
              else 'equipo'
            end as "grupo",
            ${PERSONA('d.id_usuario_origen')}  as "remitente",
            ${PERSONA('d.id_usuario_destino')} as "destinatario"
       from derivaciones d
       join hojas_ruta h on h.id = d.id_hoja_ruta
       cross join lateral (
         select case when d.estado = 'recibida' then d.limite_atencion
                     else d.limite_aceptacion end as limite
       ) l
      where d.tipo = 'interna'
        and (
              (d.id_usuario_destino = $1 and d.estado in ('derivada', 'recibida'))
           or (d.id_usuario_origen = $1 and d.estado = 'derivada')
           or (d.id_unidad_destino = any($2::int[]) and d.estado in ('derivada', 'recibida'))
        )
      order by l.limite`,
    [idUsuario, unidadesEquipo],
  );
  return rows;
}
