// Repositorio: consultas sobre hojas de ruta y sus documentos
import { PoolClient } from 'pg';
import { pool } from '../../config/database';
import { DatosHoja } from './hojas.schema';

export interface Remitente {
  nombre: string;
  cargo: string;
  dependencia: string;
  contacto: string | null;
}

export async function listarTipos(): Promise<{ id: number; nombre: string }[]> {
  const { rows } = await pool.query(
    'select id, nombre from tipos_tramite where activo order by id',
  );
  return rows;
}

export async function tipoActivo(id: number): Promise<boolean> {
  const { rows } = await pool.query('select 1 from tipos_tramite where id = $1 and activo', [id]);
  return rows.length > 0;
}

export async function datosRemitente(idUsuario: string): Promise<Remitente> {
  const { rows } = await pool.query(
    `select p.nombres || ' ' || p.apellidos as nombre,
            c.nombre  as cargo,
            un.nombre as dependencia,
            p.celular as contacto
       from usuarios u
       join personas p  on p.id  = u.id_persona
       join cargos c    on c.id  = p.id_cargo
       join unidades un on un.id = c.id_unidad
      where u.id = $1`,
    [idUsuario],
  );
  return rows[0];
}

// Paso activo de cada hoja (h): se usa para saber dónde está
export const UBICACION_JOIN = `
       left join lateral (
         select d.id, d.estado, d.destino_externo,
                p.nombres || ' ' || p.apellidos as destino
           from derivaciones d
           left join usuarios u  on u.id = d.id_usuario_destino
           left join personas p  on p.id = u.id_persona
          where d.id_hoja_ruta = h.id and d.estado in ('derivada', 'recibida', 'externa')
       ) a on true`;

// Texto corto de dónde está la hoja (requiere UBICACION_JOIN)
export const UBICACION = `
            case
              when h.estado = 'anulada'  then 'Anulada'
              when h.estado = 'creada'   then 'Despacho'
              when a.estado = 'derivada' then 'En camino a ' || a.destino
              when a.estado = 'recibida' then a.destino
              when a.estado = 'externa'  then a.destino_externo
              when h.estado = 'en_curso' then 'Despacho'
              when h.estado = 'concluida' and exists (
                     select 1 from envios_archivo e join conclusiones c on c.id = e.id_conclusion
                      where c.id_hoja_ruta = h.id and c.desconcluida_en is null)
                then 'Enviada a Archivo (pendiente de archivar)'
              when h.estado = 'concluida' then 'Despacho (concluida, por verificar)'
              when h.estado = 'archivada' then
                'Archivo (' || (select a.fojas from archivo a
                                 where a.id_hoja_ruta = h.id and a.fecha_salida is null
                                 order by a.id desc limit 1) || ' fojas)'
            end as "ubicacion"`;

// Datos de contacto de una persona (para la ventanita que aparece al pasar el mouse)
const PERSONA = (columna: string) => `
  (select jsonb_build_object('nombre', xp.nombres || ' ' || xp.apellidos, 'cargo', xc.nombre,
                             'unidad', xn.nombre, 'celular', xp.celular)
     from usuarios xu
     join personas xp on xp.id = xu.id_persona
     join cargos xc   on xc.id = xp.id_cargo
     join unidades xn on xn.id = xc.id_unidad
    where xu.id = ${columna})`;

// Orden de la lista: el texto viene de una lista cerrada, nunca de lo que escribe la persona
const ORDEN_HOJAS = {
  reciente: 'h.fecha_ingreso desc',
  antigua: 'h.fecha_ingreso asc',
  codigo: 'h.gestion desc, h.correlativo desc',
  urgente: "array_position(array['urgente','prioritario','rutinario'], h.categoria), h.fecha_ingreso desc",
} as const;

export type OrdenHojas = keyof typeof ORDEN_HOJAS;

export async function listarHojas(
  estados: readonly string[],
  buscar: string,
  limite: number,
  desde: number,
  orden: OrdenHojas = 'reciente',
) {
  const patron = `%${buscar.replace(/[\\%_]/g, '\\$&')}%`;
  const { rows } = await pool.query(
    `select h.id,
            h.nro_tramite   as "nroTramite",
            t.nombre        as "tipoTramite",
            h.estado,
            h.categoria,
            h.cite,
            h.referencia,
            h.descripcion,
            h.fecha_ingreso as "fechaIngreso",
            (select count(*) from documentos d where d.id_hoja_ruta = h.id)::int as "archivos",
            a.id     as "idDerivacionActiva",
            a.estado as "estadoPaso",
            ${UBICACION},
            (select jsonb_build_object(
                      'estado', d.estado,
                      'fechaEnvio', d.fecha_envio,
                      'externa', d.destino_externo,
                      'destino', ${PERSONA('d.id_usuario_destino')},
                      'origen', ${PERSONA('d.id_usuario_origen')})
               from derivaciones d where d.id = a.id) as "paso",
            ${PERSONA('h.id_usuario_creador')} as "creador",
            count(*) over()::int as "total"
       from hojas_ruta h
       join tipos_tramite t on t.id = h.id_tipo_tramite
       ${UBICACION_JOIN}
      where h.estado = any($1::text[])
        and concat_ws(' ', h.nro_tramite, h.cite, h.referencia, h.descripcion,
                      h.procedencia, t.nombre) ilike $2
      order by ${ORDEN_HOJAS[orden] ?? ORDEN_HOJAS.reciente}, h.id desc
      limit $3 offset $4`,
    [estados, patron, limite, desde],
  );
  return {
    total: (rows[0]?.total ?? 0) as number,
    hojas: rows.map(({ total: _total, ...hoja }) => hoja),
  };
}

export async function contarPorEstado(): Promise<Record<string, number>> {
  const { rows } = await pool.query(
    'select estado, count(*)::int as cantidad from hojas_ruta group by estado',
  );
  return Object.fromEntries(rows.map((r) => [r.estado, r.cantidad]));
}

export async function obtenerHoja(id: number) {
  const { rows } = await pool.query(
    `select h.id,
            h.nro_tramite           as "nroTramite",
            t.nombre                as "tipoTramite",
            h.estado,
            h.categoria,
            h.fecha_ingreso         as "fechaIngreso",
            h.cite,
            h.referencia,
            h.procedencia,
            h.descripcion,
            h.observacion,
            h.remitente_nombre      as "remitenteNombre",
            h.remitente_cargo       as "remitenteCargo",
            h.remitente_dependencia as "remitenteDependencia",
            h.remitente_contacto    as "remitenteContacto",
            h.motivo_anulacion      as "motivoAnulacion",
            p.nombres || ' ' || p.apellidos as "creadoPor",
            un.nombre               as "oficina"
       from hojas_ruta h
       join tipos_tramite t on t.id = h.id_tipo_tramite
       join usuarios u      on u.id = h.id_usuario_creador
       join personas p      on p.id = u.id_persona
       join cargos c        on c.id = p.id_cargo
       join unidades un     on un.id = c.id_unidad
      where h.id = $1`,
    [id],
  );
  return rows[0] ?? null;
}

// Fotos de respaldo de la hoja, con el paso al que pertenecen
export async function listarFotos(idHoja: number) {
  const { rows } = await pool.query(
    `select id_derivacion as "idDerivacion", ruta_archivo as "ruta"
       from documentos
      where id_hoja_ruta = $1 and clase = 'respaldo'
      order by id`,
    [idHoja],
  );
  return rows as { idDerivacion: number; ruta: string }[];
}

export async function registrarVistaFotos(db: PoolClient, idHoja: number) {
  await db.query("select registrar_accion('ver fotos de respaldo', $1::bigint)", [idHoja]);
}

export async function listarDocumentos(idHoja: number) {
  const { rows } = await pool.query(
    `select d.id,
            d.clase,
            d.nombre_archivo as "nombre",
            d.tamano_bytes   as "tamano",
            d.subido_en      as "subidoEn",
            p.nombres || ' ' || p.apellidos as "subidoPor"
       from documentos d
       join usuarios u on u.id = d.subido_por
       join personas p on p.id = u.id_persona
      where d.id_hoja_ruta = $1
      order by d.id`,
    [idHoja],
  );
  return rows;
}

export async function obtenerDocumento(idHoja: number, idDocumento: number) {
  const { rows } = await pool.query(
    `select ruta_archivo as "ruta", nombre_archivo as "nombre"
       from documentos where id = $2 and id_hoja_ruta = $1`,
    [idHoja, idDocumento],
  );
  return (rows[0] ?? null) as { ruta: string; nombre: string } | null;
}

// El número de trámite, la fecha y el creador los pone la base de datos
export async function insertarHoja(db: PoolClient, d: DatosHoja, remitente: Remitente) {
  const { rows } = await db.query(
    `insert into hojas_ruta
       (id_tipo_tramite, cite, referencia, procedencia, descripcion, observacion, categoria,
        remitente_nombre, remitente_cargo, remitente_dependencia, remitente_contacto)
     values ($1, nullif($2::text, ''), $3, nullif($4::text, ''), nullif($5::text, ''),
             nullif($6::text, ''), $7, $8, $9, $10, nullif($11::text, ''))
     returning id, nro_tramite as "nroTramite"`,
    [
      d.idTipoTramite,
      d.cite,
      d.referencia,
      d.procedencia,
      d.descripcion,
      d.observacion,
      d.categoria,
      remitente.nombre,
      remitente.cargo,
      remitente.dependencia,
      d.remitenteContacto,
    ],
  );
  return rows[0] as { id: number; nroTramite: string };
}

export async function insertarDocumento(
  db: PoolClient,
  idHoja: number,
  nombre: string,
  ruta: string,
  tipo: string,
  tamano: number,
) {
  await db.query(
    `insert into documentos (id_hoja_ruta, clase, nombre_archivo, ruta_archivo, tipo_mime, tamano_bytes)
     values ($1, 'documento', $2, $3, $4, $5)`,
    [idHoja, nombre, ruta, tipo, tamano],
  );
}

export async function anularHoja(db: PoolClient, id: number, motivo: string): Promise<boolean> {
  const { rows } = await db.query(
    `update hojas_ruta set estado = 'anulada', motivo_anulacion = $2
      where id = $1 and estado = 'creada' returning id`,
    [id, motivo],
  );
  return rows.length > 0;
}

export async function registrarVista(db: PoolClient, idHoja: number, nombre: string) {
  await db.query(
    "select registrar_accion('ver archivo', $1::bigint, jsonb_build_object('archivo', $2::text))",
    [idHoja, nombre],
  );
}
