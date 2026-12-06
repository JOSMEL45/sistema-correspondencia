// Repositorio: números para la pantalla de inicio (actividad por día y hojas por tipo)
import { pool } from '../../config/database';

const ZONA = 'America/La_Paz';

// Acciones de un año: hojas registradas, envíos, aceptaciones o rechazos y conclusiones.
// Con idUsuario = null cuenta las de todas las personas (Administrador).
export async function actividadPorDia(idUsuario: string | null, anio: number) {
  const { rows } = await pool.query(
    `with acciones as (
       select fecha_ingreso as fecha from hojas_ruta
        where ($1::uuid is null or id_usuario_creador = $1)
       union all
       select fecha_envio from derivaciones
        where ($1::uuid is null or id_usuario_origen = $1)
       union all
       select fecha_respuesta from derivaciones
        where fecha_respuesta is not null and ($1::uuid is null or id_usuario_respuesta = $1)
       union all
       select fecha from conclusiones
        where ($1::uuid is null or id_usuario = $1)
     )
     select to_char((fecha at time zone '${ZONA}')::date, 'YYYY-MM-DD') as dia,
            count(*)::int as total
       from acciones
      where extract(year from fecha at time zone '${ZONA}') = $2
      group by 1
      order by 1`,
    [idUsuario, anio],
  );
  return rows as { dia: string; total: number }[];
}

// Hojas de ruta del año por tipo de trámite.
// Con idUsuario = null cuenta todas; si no, solo las que la persona registró, envió o recibió.
export async function hojasPorTipo(idUsuario: string | null, anio: number) {
  const { rows } = await pool.query(
    `select t.nombre as tipo, count(*)::int as total
       from hojas_ruta h
       join tipos_tramite t on t.id = h.id_tipo_tramite
      where h.gestion = $2
        and h.estado <> 'anulada'
        and (
              $1::uuid is null
           or h.id_usuario_creador = $1
           or exists (select 1 from derivaciones d
                       where d.id_hoja_ruta = h.id
                         and (d.id_usuario_origen = $1 or d.id_usuario_destino = $1))
        )
      group by t.nombre
      order by total desc, t.nombre`,
    [idUsuario, anio],
  );
  return rows as { tipo: string; total: number }[];
}

// Primer año con hojas registradas, para la lista de años
export async function primerAnio(): Promise<number | null> {
  const { rows } = await pool.query(`select min(gestion)::int as anio from hojas_ruta`);
  return rows[0]?.anio ?? null;
}
