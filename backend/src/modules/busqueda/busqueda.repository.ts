// Repositorio: búsqueda de hojas de ruta y su ubicación actual
import { pool } from '../../config/database';
import { UBICACION, UBICACION_JOIN } from '../hojas/hojas.repository';
import { Filtros } from './busqueda.schema';

// Alias propios (xu, xp, xc, xn) para no confundirse con las tablas de la consulta principal
const PERSONA = (columna: string) => `
  (select jsonb_build_object('nombre', xp.nombres || ' ' || xp.apellidos, 'cargo', xc.nombre,
                             'unidad', xn.nombre, 'celular', xp.celular)
     from usuarios xu
     join personas xp on xp.id = xu.id_persona
     join cargos xc   on xc.id = xp.id_cargo
     join unidades xn on xn.id = xc.id_unidad
    where xu.id = ${columna})`;

export async function hojaPorCodigo(codigo: string) {
  const { rows } = await pool.query(
    `select h.id, h.nro_tramite as "nroTramite", t.nombre as "tipoTramite", h.referencia,
            h.estado, h.categoria, h.fecha_ingreso as "fechaIngreso",
            ${PERSONA('h.id_usuario_creador')} as "creador"
       from hojas_ruta h join tipos_tramite t on t.id = h.id_tipo_tramite
      where h.nro_tramite = $1`,
    [codigo],
  );
  return rows[0] ?? null;
}

// Paso activo con la persona que tiene la hoja y los tiempos de su plazo
export async function pasoActivo(idHoja: number) {
  const { rows } = await pool.query(
    `select d.estado, d.destino_externo as "destinoExterno", d.plazo_dias as "plazoDias",
            d.fecha_envio as "fechaEnvio", d.fecha_respuesta as "fechaRespuesta",
            case when d.estado = 'recibida' then d.limite_atencion else d.limite_aceptacion end as "limite",
            segundos_habiles(now(),
              case when d.estado = 'recibida' then d.limite_atencion else d.limite_aceptacion end
            ) as "segundosRestantes",
            segundos_habiles(
              case when d.estado = 'recibida' then d.limite_atencion else d.limite_aceptacion end,
              now()) as "segundosAtraso",
            segundos_habiles(d.fecha_envio, now()) as "segundosEnPausa",
            ${PERSONA('d.id_usuario_destino')} as "persona"
       from derivaciones d
      where d.id_hoja_ruta = $1 and d.estado in ('derivada', 'recibida', 'externa')`,
    [idHoja],
  );
  return rows[0] ?? null;
}

// Desde cuándo está la hoja en Despacho cuando no tiene paso activo
export async function ultimoMovimiento(idHoja: number): Promise<string | null> {
  const { rows } = await pool.query(
    `select greatest(
              (select max(greatest(d.fecha_envio, d.fecha_respuesta, d.fecha_cierre))
                 from derivaciones d where d.id_hoja_ruta = $1),
              (select max(c.desconcluida_en) from conclusiones c where c.id_hoja_ruta = $1)
            ) as "fecha"`,
    [idHoja],
  );
  return rows[0]?.fecha ?? null;
}

export async function conclusionActual(idHoja: number) {
  const { rows } = await pool.query(
    `select c.fecha, ${PERSONA('c.id_usuario')} as "concluidoPor",
            e.fecha as "fechaEnvio", a.fojas, a.fecha_archivo as "fechaArchivo",
            ${PERSONA('a.id_usuario_archivista')} as "archivista"
       from conclusiones c
       left join envios_archivo e on e.id_conclusion = c.id
       left join archivo a on a.id_conclusion = c.id and a.fecha_salida is null
      where c.id_hoja_ruta = $1 and c.desconcluida_en is null`,
    [idHoja],
  );
  return rows[0] ?? null;
}

export async function resumenRuta(idHoja: number) {
  const { rows } = await pool.query(
    `select d.nro_paso as "nroPaso", d.tipo, d.estado,
            d.fecha_envio as "fechaEnvio", d.fecha_respuesta as "fechaRespuesta",
            uo.nombre as "de",
            coalesce(ud.nombre, d.destino_externo) as "para"
       from derivaciones d
       join unidades uo      on uo.id = d.id_unidad_origen
       left join unidades ud on ud.id = d.id_unidad_destino
      where d.id_hoja_ruta = $1
      order by d.nro_paso`,
    [idHoja],
  );
  return rows;
}

// Unidades del usuario: la suya y, si es jefe, también sus áreas de apoyo
export async function misUnidades(idUnidad: number, esJefe: boolean): Promise<number[]> {
  const { rows } = await pool.query(
    'select id from unidades where id = $1 or ($2 and id_unidad_padre = $1)',
    [idUnidad, esJefe],
  );
  return rows.map((r) => r.id);
}

// unidades = null: puede ver todas las hojas
export async function buscar(f: Filtros, idUsuario: string, unidades: number[] | null, limite: number) {
  const patron = `%${f.texto.replace(/[\\%_]/g, '\\$&')}%`;
  const { rows } = await pool.query(
    `select h.id,
            h.nro_tramite   as "nroTramite",
            t.nombre        as "tipoTramite",
            h.estado,
            h.categoria,
            h.cite,
            h.referencia,
            h.fecha_ingreso as "fechaIngreso",
            ${UBICACION},
            count(*) over()::int as "total"
       from hojas_ruta h
       join tipos_tramite t on t.id = h.id_tipo_tramite
       ${UBICACION_JOIN}
      where concat_ws(' ', h.nro_tramite, h.cite, h.referencia, h.descripcion,
                      h.procedencia, h.remitente_nombre, t.nombre) ilike $1
        and ($2 = '' or h.estado = $2)
        and ($3 = 0 or h.id_tipo_tramite = $3)
        and ($4 = '' or h.categoria = $4)
        and ($5 = '' or h.fecha_ingreso >= ($5::date)::timestamp at time zone 'America/La_Paz')
        and ($6 = '' or h.fecha_ingreso < ($6::date + 1)::timestamp at time zone 'America/La_Paz')
        and ($7::int[] is null or exists (
              select 1 from derivaciones x
               where x.id_hoja_ruta = h.id
                 and ($8 in (x.id_usuario_origen, x.id_usuario_destino)
                      or x.id_unidad_origen = any($7::int[])
                      or x.id_unidad_destino = any($7::int[]))))
      order by h.fecha_ingreso desc
      limit $9 offset $10`,
    [
      patron,
      f.estado,
      f.idTipo,
      f.categoria,
      f.desde,
      f.hasta,
      unidades,
      idUsuario,
      limite,
      (f.pagina - 1) * limite,
    ],
  );
  return {
    total: (rows[0]?.total ?? 0) as number,
    hojas: rows.map(({ total: _total, ...hoja }) => hoja),
  };
}
