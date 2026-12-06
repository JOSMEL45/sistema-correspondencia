// Repositorio: consultas sobre derivaciones y bandejas
import { PoolClient } from 'pg';
import { pool } from '../../config/database';
import { Persona } from './derivaciones.reglas';
import { DatosDerivacion, PestanaBandeja } from './derivaciones.schema';

export async function personasActivas(): Promise<Persona[]> {
  const { rows } = await pool.query(
    `select u.id,
            p.nombres || ' ' || p.apellidos           as "nombre",
            c.nombre                                  as "cargo",
            r.nombre                                  as "rol",
            un.id                                     as "idUnidad",
            un.id_unidad_padre                        as "idUnidadPadre",
            un.nombre                                 as "unidad",
            coalesce(pa.nombre, un.nombre)            as "unidadPrincipal",
            un.puede_iniciar                          as "esDespacho",
            coalesce(pa.participa_ruta, un.participa_ruta) as "participa"
       from usuarios u
       join roles r     on r.id  = u.id_rol
       join personas p  on p.id  = u.id_persona
       join cargos c    on c.id  = p.id_cargo
       join unidades un on un.id = c.id_unidad
       left join unidades pa on pa.id = un.id_unidad_padre
      where u.activo
      order by coalesce(pa.nombre, un.nombre), r.nombre, p.apellidos`,
  );
  return rows;
}

export async function listarProveidos(): Promise<{ id: number; texto: string }[]> {
  const { rows } = await pool.query('select id, texto from proveidos where activo order by id');
  return rows;
}

export async function resumenHoja(idHoja: number) {
  const { rows } = await pool.query(
    `select h.id, h.nro_tramite as "nroTramite", h.referencia, h.estado, t.nombre as "tipoTramite"
       from hojas_ruta h join tipos_tramite t on t.id = h.id_tipo_tramite
      where h.id = $1`,
    [idHoja],
  );
  return rows[0] ?? null;
}

// Datos de una persona como objeto: nombre, cargo, unidad y celular
const PERSONA = (columna: string) => `
  (select jsonb_build_object('nombre', p.nombres || ' ' || p.apellidos, 'cargo', c.nombre,
                             'unidad', un.nombre, 'celular', p.celular)
     from usuarios u
     join personas p  on p.id  = u.id_persona
     join cargos c    on c.id  = p.id_cargo
     join unidades un on un.id = c.id_unidad
    where u.id = ${columna})`;

// Hoja devuelta: alguien rechazó lo que esta persona envió y no pasó nada después
const DEVUELTA = `
  d.id_usuario_origen = $1 and d.estado = 'rechazada'
  and d.nro_paso = (select max(x.nro_paso) from derivaciones x where x.id_hoja_ruta = d.id_hoja_ruta)
  and exists (select 1 from hojas_ruta hx
               where hx.id = d.id_hoja_ruta and hx.estado in ('creada', 'en_curso'))`;

const FILTROS: Record<PestanaBandeja, string> = {
  entrada: `(d.id_usuario_destino = $1 and d.estado = 'derivada') or (${DEVUELTA})`,
  recepcion: "d.id_usuario_destino = $1 and d.estado = 'recibida'",
  enviados: "d.id_usuario_origen = $1 and d.estado = 'derivada'",
};

export async function bandeja(idUsuario: string, pestana: PestanaBandeja) {
  const limite =
    pestana === 'recepcion'
      ? 'd.limite_atencion'
      : "case when d.estado = 'rechazada' then null else d.limite_aceptacion end";
  const { rows } = await pool.query(
    `select d.id,
            d.id_hoja_ruta    as "idHoja",
            h.nro_tramite     as "nroTramite",
            t.nombre          as "tipoTramite",
            h.referencia,
            h.categoria,
            d.nro_paso        as "nroPaso",
            d.proveido,
            d.observacion,
            d.fojas,
            d.nro_carpeta     as "nroCarpeta",
            d.plazo_dias      as "plazoDias",
            d.fecha_envio     as "fechaEnvio",
            d.fecha_respuesta as "fechaRecepcion",
            ${limite}         as "limite",
            segundos_habiles(now(), ${limite}) as "segundosRestantes",
            segundos_habiles(${limite}, now()) as "segundosAtraso",
            case when d.estado = 'rechazada' then 'devuelta' else 'derivada' end as "tipo",
            d.motivo_rechazo  as "motivo",
            -- En una hoja devuelta, el "remitente" es quien la rechazó
            case when d.estado = 'rechazada' then ${PERSONA('d.id_usuario_destino')}
                 else ${PERSONA('d.id_usuario_origen')} end as "remitente",
            ${PERSONA('d.id_usuario_destino')} as "destinatario"
       from derivaciones d
       join hojas_ruta h    on h.id = d.id_hoja_ruta
       join tipos_tramite t on t.id = h.id_tipo_tramite
      where ${FILTROS[pestana]}
      order by ${limite} nulls last, d.fecha_envio
      limit 500`,
    [idUsuario],
  );
  return rows;
}

export async function conteos(idUsuario: string): Promise<Record<PestanaBandeja, number>> {
  const { rows } = await pool.query(
    `select count(*) filter (where ${FILTROS.entrada})::int   as "entrada",
            count(*) filter (where ${FILTROS.recepcion})::int as "recepcion",
            count(*) filter (where ${FILTROS.enviados})::int  as "enviados"
       from derivaciones d
      where $1 in (d.id_usuario_destino, d.id_usuario_origen)`,
    [idUsuario],
  );
  return rows[0];
}

// ---------- Dentro de una transacción ----------

// Bloquea la hoja para que dos personas no la deriven al mismo tiempo
export async function bloquearHoja(db: PoolClient, idHoja: number): Promise<string | null> {
  const { rows } = await db.query('select estado from hojas_ruta where id = $1 for update', [idHoja]);
  return rows[0]?.estado ?? null;
}

export async function derivacionActiva(db: PoolClient, idHoja: number) {
  const { rows } = await db.query(
    `select id, estado, id_usuario_destino as "idDestino"
       from derivaciones
      where id_hoja_ruta = $1 and estado in ('derivada', 'recibida', 'externa')
      for update`,
    [idHoja],
  );
  return (rows[0] ?? null) as { id: number; estado: string; idDestino: string | null } | null;
}

export async function hojaDeDerivacion(db: PoolClient, id: number): Promise<number | null> {
  const { rows } = await db.query('select id_hoja_ruta as "idHoja" from derivaciones where id = $1', [id]);
  return rows[0]?.idHoja ?? null;
}

export async function bloquearDerivacion(db: PoolClient, id: number) {
  const { rows } = await db.query(
    `select id, id_hoja_ruta as "idHoja", estado,
            id_usuario_origen as "idOrigen", id_usuario_destino as "idDestino"
       from derivaciones where id = $1 for update`,
    [id],
  );
  return (rows[0] ?? null) as {
    id: number;
    idHoja: number;
    estado: string;
    idOrigen: string;
    idDestino: string | null;
  } | null;
}

export async function cambiarEstado(db: PoolClient, id: number, estado: string) {
  await db.query('update derivaciones set estado = $2 where id = $1', [id, estado]);
}

export async function cambiarEstadoHoja(db: PoolClient, idHoja: number, estado: string) {
  await db.query('update hojas_ruta set estado = $2 where id = $1 and estado <> $2', [idHoja, estado]);
}

// El usuario de origen, la unidad, el número de paso y los plazos los pone la base de datos
export async function insertarDerivacion(db: PoolClient, d: DatosDerivacion) {
  const interna = d.tipo === 'interna';
  const { rows } = await db.query(
    `insert into derivaciones
       (id_hoja_ruta, tipo, id_usuario_destino, destino_externo, id_proveido, proveido,
        observacion, fojas, nro_carpeta, plazo_dias)
     values ($1, $2, $3::uuid, $4, nullif($5::int, 0), $6, nullif($7::text, ''), $8,
             nullif($9::text, ''), $10::int)
     returning id, nro_paso as "nroPaso"`,
    [
      d.idHoja,
      d.tipo,
      interna ? d.idDestino : null,
      interna ? null : d.destinoExterno,
      d.idProveido,
      d.proveido,
      d.observacion,
      d.fojas,
      d.nroCarpeta,
      interna ? d.plazoDias : null,
    ],
  );
  return rows[0] as { id: number; nroPaso: number };
}

export async function insertarArchivo(
  db: PoolClient,
  idHoja: number,
  idDerivacion: number,
  clase: 'documento' | 'respaldo',
  nombre: string,
  ruta: string,
  tipo: string,
  tamano: number,
) {
  await db.query(
    `insert into documentos
       (id_hoja_ruta, id_derivacion, clase, nombre_archivo, ruta_archivo, tipo_mime, tamano_bytes)
     values ($1, $2, $3, $4, $5, $6, $7)`,
    [idHoja, idDerivacion, clase, nombre, ruta, tipo, tamano],
  );
}

export async function aceptar(db: PoolClient, ids: number[], idUsuario: string): Promise<number> {
  const { rows } = await db.query(
    `update derivaciones set estado = 'recibida'
      where id = any($1::bigint[]) and id_usuario_destino = $2 and estado = 'derivada'
      returning id`,
    [ids, idUsuario],
  );
  return rows.length;
}

export async function rechazar(db: PoolClient, id: number, motivo: string) {
  await db.query(
    "update derivaciones set estado = 'rechazada', motivo_rechazo = $2 where id = $1",
    [id, motivo],
  );
}

export async function retractar(db: PoolClient, id: number, motivo: string) {
  await db.query(
    "update derivaciones set estado = 'retractada', motivo_retiro = $2 where id = $1",
    [id, motivo],
  );
}

export async function registrarRetorno(db: PoolClient, id: number, observacion: string) {
  await db.query(
    `update derivaciones set estado = 'retornada', observacion_retorno = nullif($2::text, '')
      where id = $1`,
    [id, observacion],
  );
}

// Tras un rechazo o retiro, quien envió vuelve a tener la hoja
export async function devolverAlRemitente(db: PoolClient, idHoja: number, idRemitente: string) {
  const { rows } = await db.query(
    `select id from derivaciones
      where id_hoja_ruta = $1 and id_usuario_destino = $2 and estado = 'atendida'
      order by nro_paso desc limit 1`,
    [idHoja, idRemitente],
  );
  if (rows[0]) {
    await cambiarEstado(db, rows[0].id, 'recibida');
    return;
  }
  // Si nunca llegó a avanzar, la hoja vuelve a ser "Nueva" en Despacho
  await db.query(
    `update hojas_ruta set estado = 'creada'
      where id = $1 and estado = 'en_curso'
        and not exists (select 1 from derivaciones
                         where id_hoja_ruta = $1 and estado not in ('rechazada', 'retractada'))`,
    [idHoja],
  );
}

export async function ruta(idHoja: number) {
  const { rows } = await pool.query(
    `select d.id,
            d.nro_paso            as "nroPaso",
            d.tipo,
            d.estado,
            d.fecha_envio         as "fechaEnvio",
            d.fecha_respuesta     as "fechaRespuesta",
            d.fecha_cierre        as "fechaCierre",
            d.limite_aceptacion   as "limiteAceptacion",
            d.limite_atencion     as "limiteAtencion",
            d.proveido,
            d.observacion,
            d.fojas,
            d.nro_carpeta         as "nroCarpeta",
            d.plazo_dias          as "plazoDias",
            d.destino_externo     as "destinoExterno",
            d.motivo_rechazo      as "motivoRechazo",
            d.motivo_retiro       as "motivoRetiro",
            d.observacion_retorno as "observacionRetorno",
            -- Atraso en días hábiles (en segundos): para aceptar y para atender
            case when d.tipo = 'interna' then
              segundos_habiles(d.limite_aceptacion, coalesce(d.fecha_respuesta, d.fecha_cierre, now()))
            else 0 end as "atrasoAceptacion",
            case when d.limite_atencion is not null and d.estado <> 'rechazada' then
              segundos_habiles(d.limite_atencion, coalesce(d.fecha_cierre, now()))
            else 0 end as "atrasoAtencion",
            ${PERSONA('d.id_usuario_origen')}  as "remitente",
            ${PERSONA('d.id_usuario_destino')} as "destinatario"
       from derivaciones d
      where d.id_hoja_ruta = $1
      order by d.nro_paso`,
    [idHoja],
  );
  return rows;
}

export async function participo(idHoja: number, idUsuario: string): Promise<boolean> {
  const { rows } = await pool.query(
    `select 1 from derivaciones
      where id_hoja_ruta = $1 and $2 in (id_usuario_origen, id_usuario_destino) limit 1`,
    [idHoja, idUsuario],
  );
  return rows.length > 0;
}
