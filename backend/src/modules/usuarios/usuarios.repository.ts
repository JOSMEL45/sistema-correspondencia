// Repositorio: consultas a la base de datos sobre usuarios
import { PoolClient } from 'pg';
import { pool } from '../../config/database';
import { Unidad } from './usuarios.reglas';
import { DatosPersona } from './usuarios.schema';

export interface FichaUsuario {
  id: string;
  nombreUsuario: string;
  nombres: string;
  apellidos: string;
  ci: string;
  ciExpedido: string;
  celular: string | null;
  correo: string | null;
  sexo: string | null;
  rol: string;
  cargo: string;
  idUnidad: number;
  unidad: string;
  activo: boolean;
  fechaHabilitacion: string;
}

const CAMPOS = `
  u.id,
  u.nombre_usuario     as "nombreUsuario",
  p.nombres,
  p.apellidos,
  p.ci,
  p.ci_expedido        as "ciExpedido",
  p.celular,
  p.correo,
  p.sexo,
  r.nombre             as "rol",
  c.nombre             as "cargo",
  un.id                as "idUnidad",
  un.nombre            as "unidad",
  u.activo,
  u.fecha_habilitacion as "fechaHabilitacion"`;

const TABLAS = `
  from usuarios u
  join roles r     on r.id  = u.id_rol
  join personas p  on p.id  = u.id_persona
  join cargos c    on c.id  = p.id_cargo
  join unidades un on un.id = c.id_unidad`;

export async function listarUnidades(): Promise<Unidad[]> {
  const { rows } = await pool.query(
    `select id, nombre,
            id_unidad_padre as "idPadre",
            puede_iniciar   as "esDespacho",
            activo
       from unidades
      order by coalesce(id_unidad_padre, id), id_unidad_padre nulls first, nombre`,
  );
  return rows;
}

export async function listarCargos(): Promise<{ nombre: string; idUnidad: number }[]> {
  const { rows } = await pool.query(
    `select nombre, id_unidad as "idUnidad" from cargos where activo order by nombre`,
  );
  return rows;
}

// unidades = null significa "todos los usuarios"
export async function listarUsuarios(
  unidades: number[] | null,
  buscar: string,
  limite: number,
  desde: number,
) {
  const patron = `%${buscar.replace(/[\\%_]/g, '\\$&')}%`;
  const { rows } = await pool.query(
    `select ${CAMPOS}, count(*) over()::int as "total"
     ${TABLAS}
      where ($1::int[] is null or (r.nombre = 'Tecnico' and un.id = any($1::int[])))
        and concat_ws(' ', p.nombres, p.apellidos, u.nombre_usuario, p.ci, c.nombre) ilike $2
      order by u.activo desc, p.apellidos, p.nombres
      limit $3 offset $4`,
    [unidades, patron, limite, desde],
  );
  return {
    total: (rows[0]?.total ?? 0) as number,
    usuarios: rows.map(({ total: _total, ...usuario }) => usuario as FichaUsuario),
  };
}

export async function obtenerUsuario(id: string): Promise<FichaUsuario | null> {
  const { rows } = await pool.query(`select ${CAMPOS} ${TABLAS} where u.id = $1`, [id]);
  return rows[0] ?? null;
}

export async function existeNombreUsuario(nombre: string): Promise<boolean> {
  const { rows } = await pool.query('select 1 from usuarios where nombre_usuario = $1', [nombre]);
  return rows.length > 0;
}

// El cargo se escribe libremente; si no existe en la unidad, se agrega
async function obtenerCargo(db: PoolClient, nombre: string, idUnidad: number): Promise<number> {
  const existente = await db.query(
    'select id from cargos where id_unidad = $1 and lower(nombre) = lower($2) limit 1',
    [idUnidad, nombre],
  );
  if (existente.rows[0]) {
    return existente.rows[0].id;
  }
  const nuevo = await db.query(
    'insert into cargos (nombre, id_unidad) values ($1, $2) returning id',
    [nombre, idUnidad],
  );
  return nuevo.rows[0].id;
}

export async function insertarUsuario(
  db: PoolClient,
  id: string,
  nombreUsuario: string,
  rol: string,
  d: DatosPersona,
) {
  const idCargo = await obtenerCargo(db, d.cargo, d.idUnidad);
  const persona = await db.query(
    `insert into personas
       (nombres, apellidos, ci, ci_expedido, celular, celular_actualizado_en, correo, sexo, id_cargo)
     values ($1, $2, $3, $4, nullif($5::text, ''),
             case when $5::text <> '' then now() end, nullif($6::text, ''), $7, $8)
     returning id`,
    [d.nombres, d.apellidos, d.ci, d.ciExpedido, d.celular, d.correo, d.sexo, idCargo],
  );
  await db.query(
    `insert into usuarios (id, id_persona, id_rol, nombre_usuario)
     select $1::uuid, $2::int, id, $3::text from roles where nombre = $4`,
    [id, persona.rows[0].id, nombreUsuario, rol],
  );
}

export async function actualizarPersona(db: PoolClient, idUsuario: string, d: DatosPersona) {
  const idCargo = await obtenerCargo(db, d.cargo, d.idUnidad);
  await db.query(
    `update personas p
        set nombres = $2, apellidos = $3, ci = $4, ci_expedido = $5,
            celular = nullif($6::text, ''),
            celular_actualizado_en = case
              when p.celular is distinct from nullif($6::text, '') then now()
              else p.celular_actualizado_en end,
            correo = nullif($7::text, ''), sexo = $8, id_cargo = $9
       from usuarios u
      where u.id = $1 and u.id_persona = p.id`,
    [idUsuario, d.nombres, d.apellidos, d.ci, d.ciExpedido, d.celular, d.correo, d.sexo, idCargo],
  );
}

// Bloquea la unidad y avisa si ya tiene otro jefe habilitado
export async function hayOtroJefe(db: PoolClient, idUnidad: number, idUsuario: string) {
  await db.query('select 1 from unidades where id = $1 for update', [idUnidad]);
  const { rows } = await db.query(
    `select 1 ${TABLAS}
      where r.nombre = 'Jefe de unidad' and u.activo and un.id = $1 and u.id <> $2`,
    [idUnidad, idUsuario],
  );
  return rows.length > 0;
}

export async function asignarJefe(db: PoolClient, idUnidad: number, idUsuario: string) {
  await db.query('update unidades set id_jefe = $2 where id = $1', [idUnidad, idUsuario]);
}

export async function quitarJefatura(db: PoolClient, idUsuario: string) {
  await db.query('update unidades set id_jefe = null where id_jefe = $1', [idUsuario]);
}

export async function tienePendientes(db: PoolClient, idUsuario: string) {
  const { rows } = await db.query(
    `select 1 from derivaciones
      where id_usuario_destino = $1 and estado in ('derivada', 'recibida') limit 1`,
    [idUsuario],
  );
  return rows.length > 0;
}

export async function cambiarActivo(db: PoolClient, id: string, activo: boolean) {
  await db.query(
    `update usuarios
        set fecha_habilitacion = case when $2::boolean and not activo then now()
                                      else fecha_habilitacion end,
            activo = $2::boolean
      where id = $1`,
    [id, activo],
  );
}

export async function marcarCambioDeContrasena(db: PoolClient, id: string, pendiente: boolean) {
  await db.query('update usuarios set debe_cambiar_contrasena = $2 where id = $1', [id, pendiente]);
}
