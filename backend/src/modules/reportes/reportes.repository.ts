// Repositorio: consultas de reportes e historial
import { pool } from '../../config/database';

// Rango de fechas en hora de Bolivia: [desde 00:00, hasta 24:00)
const RANGO = (columna: string, a: number, b: number) => `
  ${columna} >= ($${a}::date)::timestamp at time zone 'America/La_Paz'
  and ${columna} < ($${b}::date + 1)::timestamp at time zone 'America/La_Paz'`;

export async function unidades() {
  const { rows } = await pool.query(
    `select u.id, u.nombre, u.id_unidad_padre as "idPadre"
       from unidades u
      where u.activo and (u.participa_ruta or u.id_unidad_padre is not null)
      order by coalesce(u.id_unidad_padre, u.id), u.id_unidad_padre nulls first, u.nombre`,
  );
  return rows;
}

// unidades = null: todas
const ALCANCE_HOJA = `($3::int[] is null or exists (
  select 1 from derivaciones x
   where x.id_hoja_ruta = h.id
     and (x.id_unidad_origen = any($3::int[]) or x.id_unidad_destino = any($3::int[]))))`;

export async function porEstado(desde: string, hasta: string, alcance: number[] | null) {
  const { rows } = await pool.query(
    `select h.estado, count(*)::int as "cantidad"
       from hojas_ruta h
      where ${RANGO('h.fecha_ingreso', 1, 2)} and ${ALCANCE_HOJA}
      group by h.estado`,
    [desde, hasta, alcance],
  );
  return rows;
}

export async function porTipo(desde: string, hasta: string, alcance: number[] | null) {
  const { rows } = await pool.query(
    `select t.nombre as "tipo", count(*)::int as "cantidad"
       from hojas_ruta h join tipos_tramite t on t.id = h.id_tipo_tramite
      where ${RANGO('h.fecha_ingreso', 1, 2)} and ${ALCANCE_HOJA}
      group by t.nombre
      order by count(*) desc`,
    [desde, hasta, alcance],
  );
  return rows;
}

// Desempeño de cada unidad con las hojas que recibió en el periodo (tiempos en días hábiles)
export async function porUnidad(desde: string, hasta: string, alcance: number[] | null) {
  const { rows } = await pool.query(
    `with pasos as (
       select d.*,
              case when d.fecha_respuesta is not null and d.estado <> 'rechazada'
                   then segundos_habiles(d.fecha_envio, d.fecha_respuesta) end as seg_aceptar,
              case when d.estado in ('atendida', 'concluida')
                   then segundos_habiles(d.fecha_respuesta, d.fecha_cierre) end as seg_atender,
              segundos_habiles(d.limite_aceptacion,
                coalesce(d.fecha_respuesta, d.fecha_cierre, now())) as atraso_aceptar,
              case when d.limite_atencion is null or d.estado = 'rechazada' then 0
                   else segundos_habiles(d.limite_atencion, coalesce(d.fecha_cierre, now())) end as atraso_atender
         from derivaciones d
        where d.tipo = 'interna' and ${RANGO('d.fecha_envio', 1, 2)}
          and ($3::int[] is null or d.id_unidad_destino = any($3::int[]))
     )
     select u.nombre as "unidad",
            count(*)::int as "recibidas",
            count(*) filter (where p.estado in ('recibida', 'atendida', 'concluida'))::int as "aceptadas",
            count(*) filter (where p.estado = 'rechazada')::int as "rechazadas",
            count(*) filter (where p.estado in ('derivada', 'recibida'))::int as "pendientes",
            round(avg(p.seg_aceptar) / 86400.0, 2)::float as "diasPromedioAceptar",
            round(avg(p.seg_atender) / 86400.0, 2)::float as "diasPromedioAtender",
            count(*) filter (where p.atraso_aceptar > 0 or p.atraso_atender > 0)::int as "conAtraso",
            round(100.0 * count(*) filter (where p.atraso_aceptar = 0 and p.atraso_atender = 0)
                  / count(*), 1)::float as "porcentajeATiempo"
       from pasos p
       join unidades u on u.id = p.id_unidad_destino
      group by u.nombre
      order by u.nombre`,
    [desde, hasta, alcance],
  );
  return rows;
}

const PERSONA = (columna: string) => `
  (select xp.nombres || ' ' || xp.apellidos
     from usuarios xu join personas xp on xp.id = xu.id_persona
    where xu.id = ${columna})`;

export async function incumplimientos(desde: string, hasta: string, alcance: number[] | null) {
  const { rows } = await pool.query(
    `select i.nro_tramite        as "nroTramite",
            d.id_hoja_ruta       as "idHoja",
            i.nro_paso           as "nroPaso",
            i.estado,
            ${PERSONA('i.id_usuario_origen')}  as "de",
            uo.nombre            as "unidadOrigen",
            ${PERSONA('i.id_usuario_destino')} as "para",
            ud.nombre            as "unidadDestino",
            i.fecha_envio        as "fechaEnvio",
            i.limite_aceptacion  as "limiteAceptacion",
            i.fecha_respuesta    as "fechaRespuesta",
            i.atraso_aceptacion_seg as "atrasoAceptacion",
            i.limite_atencion    as "limiteAtencion",
            i.fecha_cierre       as "fechaCierre",
            i.atraso_atencion_seg as "atrasoAtencion"
       from v_incumplimientos i
       join derivaciones d on d.id = i.id_derivacion
       join unidades uo     on uo.id = d.id_unidad_origen
       left join unidades ud on ud.id = i.id_unidad_destino
      where ${RANGO('i.fecha_envio', 1, 2)}
        and ($3::int[] is null or i.id_unidad_destino = any($3::int[]))
        and (i.atraso_aceptacion_seg > 0 or i.atraso_atencion_seg > 0)
      order by i.fecha_envio desc
      limit 1000`,
    [desde, hasta, alcance],
  );
  return rows;
}

export async function acciones(): Promise<string[]> {
  const { rows } = await pool.query('select distinct accion from auditoria order by accion');
  return rows.map((r) => r.accion);
}

export async function historial(
  desde: string,
  hasta: string,
  texto: string,
  accion: string,
  limite: number,
  inicio: number,
) {
  const patron = `%${texto.replace(/[\\%_]/g, '\\$&')}%`;
  const { rows } = await pool.query(
    `select v.id,
            v.fecha_hora      as "fecha",
            v.nombre_completo as "persona",
            v.nombre_usuario  as "usuario",
            v.cargo,
            v.unidad,
            v.accion,
            v.tabla,
            v.nro_tramite     as "nroTramite",
            v.id_hoja_ruta    as "idHoja",
            v.detalle,
            count(*) over()::int as "total"
       from v_historial v
      where ${RANGO('v.fecha_hora', 1, 2)}
        and ($4 = '' or v.accion = $4)
        and concat_ws(' ', v.nombre_completo, v.nombre_usuario, v.nro_tramite, v.unidad) ilike $3
      order by v.fecha_hora desc, v.id desc
      limit $5 offset $6`,
    [desde, hasta, patron, accion, limite, inicio],
  );
  return {
    total: (rows[0]?.total ?? 0) as number,
    filas: rows.map(({ total: _total, ...fila }) => fila),
  };
}
