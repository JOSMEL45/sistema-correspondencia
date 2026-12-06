// Repositorio: consultas sobre conclusiones y archivo
import { PoolClient } from 'pg';
import { pool } from '../../config/database';
import { PestanaConclusion } from './conclusiones.schema';

const NOMBRE = (columna: string) => `
  (select p.nombres || ' ' || p.apellidos
     from usuarios u join personas p on p.id = u.id_persona
    where u.id = ${columna})`;

// Envío a Archivo hecho por Despacho para la conclusión vigente
const ENVIADA = 'exists (select 1 from envios_archivo e where e.id_conclusion = c.id)';

const FILTROS: Record<PestanaConclusion, string> = {
  concluidos: 'c.id_usuario = $1',
  por_verificar: `h.estado = 'concluida' and not ${ENVIADA}`,
  por_archivar: `h.estado = 'concluida' and ${ENVIADA}`,
  archivados: "h.estado = 'archivada'",
};

// Lista de hojas concluidas (con su conclusión vigente)
export async function listar(pestana: PestanaConclusion, idUsuario: string) {
  const { rows } = await pool.query(
    `select h.id              as "idHoja",
            h.nro_tramite     as "nroTramite",
            t.nombre          as "tipoTramite",
            h.referencia,
            h.descripcion,
            h.estado,
            c.motivo,
            c.fecha           as "fechaConclusion",
            ${NOMBRE('c.id_usuario')} as "concluidoPor",
            e.fecha           as "fechaEnvioArchivo",
            ${NOMBRE('e.id_usuario')} as "enviadoPor",
            a.fojas,
            a.fecha_archivo   as "fechaArchivo",
            a.observacion     as "observacionArchivo",
            ${NOMBRE('a.id_usuario_archivista')} as "archivista"
       from conclusiones c
       join hojas_ruta h    on h.id = c.id_hoja_ruta
       join tipos_tramite t on t.id = h.id_tipo_tramite
       left join envios_archivo e on e.id_conclusion = c.id
       left join archivo a  on a.id_conclusion = c.id and a.fecha_salida is null
      where c.desconcluida_en is null
        and ($1::uuid is not null)
        and ${FILTROS[pestana]}
      order by c.fecha desc
      limit 500`,
    [idUsuario],
  );
  return rows;
}

export async function conteos(idUsuario: string): Promise<Record<PestanaConclusion, number>> {
  const { rows } = await pool.query(
    `select count(*) filter (where ${FILTROS.concluidos})::int   as "concluidos",
            count(*) filter (where ${FILTROS.por_verificar})::int as "por_verificar",
            count(*) filter (where ${FILTROS.por_archivar})::int as "por_archivar",
            count(*) filter (where ${FILTROS.archivados})::int   as "archivados"
       from conclusiones c
       join hojas_ruta h on h.id = c.id_hoja_ruta
      where c.desconcluida_en is null and ($1::uuid is not null)`,
    [idUsuario],
  );
  return rows[0];
}

export async function conclusionVigente(db: PoolClient, idHoja: number): Promise<number | null> {
  const { rows } = await db.query(
    'select id from conclusiones where id_hoja_ruta = $1 and desconcluida_en is null for update',
    [idHoja],
  );
  return rows[0]?.id ?? null;
}

// El usuario y la fecha los pone la base de datos
export async function insertarConclusion(
  db: PoolClient,
  idHoja: number,
  idDerivacion: number,
  motivo: string,
) {
  await db.query(
    `insert into conclusiones (id_hoja_ruta, id_derivacion, motivo, id_usuario)
     values ($1, $2, $3, usuario_actual())`,
    [idHoja, idDerivacion, motivo],
  );
}

// Último paso de la hoja (Despacho concluye una hoja que volvió de la Central)
export async function ultimaDerivacion(db: PoolClient, idHoja: number): Promise<number | null> {
  const { rows } = await db.query(
    'select id from derivaciones where id_hoja_ruta = $1 order by nro_paso desc limit 1',
    [idHoja],
  );
  return rows[0]?.id ?? null;
}

export async function fueEnviada(db: PoolClient, idConclusion: number): Promise<boolean> {
  const { rows } = await db.query('select 1 from envios_archivo where id_conclusion = $1', [
    idConclusion,
  ]);
  return rows.length > 0;
}

// El usuario y la fecha los pone la base de datos
export async function enviarArchivo(db: PoolClient, idHoja: number, idConclusion: number) {
  await db.query(
    `insert into envios_archivo (id_hoja_ruta, id_conclusion, id_usuario)
     values ($1, $2, usuario_actual())`,
    [idHoja, idConclusion],
  );
  await db.query("select registrar_accion('enviar a archivo', $1::bigint)", [idHoja]);
}

export async function insertarArchivo(
  db: PoolClient,
  idHoja: number,
  idConclusion: number,
  fojas: number,
  observacion: string,
) {
  await db.query(
    `insert into archivo (id_hoja_ruta, id_conclusion, fojas, observacion, id_usuario_archivista)
     values ($1, $2, $3, nullif($4::text, ''), usuario_actual())`,
    [idHoja, idConclusion, fojas, observacion],
  );
}

export async function sacarDelArchivo(db: PoolClient, idHoja: number) {
  await db.query(
    'update archivo set fecha_salida = now() where id_hoja_ruta = $1 and fecha_salida is null',
    [idHoja],
  );
}

export async function desconcluir(db: PoolClient, idConclusion: number, motivo: string) {
  await db.query('update conclusiones set motivo_desconclusion = $2 where id = $1', [
    idConclusion,
    motivo,
  ]);
}

export async function despachoActivo(idUsuario: string): Promise<boolean> {
  const { rows } = await pool.query(
    `select 1 from usuarios u join roles r on r.id = u.id_rol
      where u.id = $1 and u.activo and r.nombre = 'Despacho'`,
    [idUsuario],
  );
  return rows.length > 0;
}

export async function personalDespacho() {
  const { rows } = await pool.query(
    `select u.id, p.nombres || ' ' || p.apellidos as "nombre", c.nombre as "cargo",
            un.nombre as "unidad", 'Despacho' as "grupo"
       from usuarios u
       join roles r     on r.id  = u.id_rol
       join personas p  on p.id  = u.id_persona
       join cargos c    on c.id  = p.id_cargo
       join unidades un on un.id = c.id_unidad
      where u.activo and r.nombre = 'Despacho'
      order by p.apellidos`,
  );
  return rows;
}

// Historial de conclusiones de una hoja (para el detalle)
export async function historial(idHoja: number) {
  const { rows } = await pool.query(
    `select c.id,
            c.motivo,
            c.fecha                  as "fecha",
            ${NOMBRE('c.id_usuario')} as "concluidoPor",
            c.desconcluida_en        as "desconcluidaEn",
            c.motivo_desconclusion   as "motivoDesconclusion",
            ${NOMBRE('c.id_usuario_desconclusion')} as "desconcluidaPor",
            e.fecha                  as "fechaEnvioArchivo",
            ${NOMBRE('e.id_usuario')} as "enviadoPor",
            a.fojas,
            a.fecha_archivo          as "fechaArchivo",
            a.observacion            as "observacionArchivo",
            a.fecha_salida           as "fechaSalida",
            ${NOMBRE('a.id_usuario_archivista')} as "archivista"
       from conclusiones c
       left join envios_archivo e on e.id_conclusion = c.id
       left join archivo a on a.id_conclusion = c.id
      where c.id_hoja_ruta = $1
      order by c.id`,
    [idHoja],
  );
  return rows;
}
