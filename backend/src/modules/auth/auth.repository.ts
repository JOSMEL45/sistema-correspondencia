// Repositorio: consultas a la base de datos
import { conUsuario, pool } from '../../config/database';

export interface Usuario {
  id: string;
  nombreUsuario: string;
  nombres: string;
  apellidos: string;
  rol: string;
  cargo: string;
  idUnidad: number;
  unidad: string;
  esDespacho: boolean;
  esArchivo: boolean;
  activo: boolean;
  debeCambiarContrasena: boolean;
}

const CONSULTA_USUARIO = `
     select u.id,
            u.nombre_usuario          as "nombreUsuario",
            p.nombres,
            p.apellidos,
            r.nombre                  as "rol",
            c.nombre                  as "cargo",
            un.id                     as "idUnidad",
            un.nombre                 as "unidad",
            un.puede_iniciar          as "esDespacho",
            un.es_archivo             as "esArchivo",
            u.activo,
            u.debe_cambiar_contrasena as "debeCambiarContrasena"
       from usuarios u
       join roles r     on r.id  = u.id_rol
       join personas p  on p.id  = u.id_persona
       join cargos c    on c.id  = p.id_cargo
       join unidades un on un.id = c.id_unidad
      where u.id = $1`;

export async function buscarUsuarioPorId(id: string): Promise<Usuario | null> {
  const { rows } = await pool.query(CONSULTA_USUARIO, [id]);
  return rows[0] ?? null;
}

// En una sola consulta: datos del usuario y si su sesión sigue abierta en Supabase Auth
export async function buscarUsuarioConSesion(id: string, idSesion: string) {
  const { rows } = await pool.query(
    `select q.*,
            exists (select 1 from auth.sessions s
                     where s.id = $2::uuid and s.user_id = q.id) as "sesionVigente"
       from (${CONSULTA_USUARIO}) q`,
    [id, idSesion],
  );
  if (!rows[0]) {
    return null;
  }
  const { sesionVigente, ...usuario } = rows[0];
  return { usuario: usuario as Usuario, sesionVigente: sesionVigente as boolean };
}

export async function registrarIngreso(id: string) {
  await conUsuario(id, async (db) => {
    await db.query('update usuarios set ultimo_acceso = now() where id = $1', [id]);
    await db.query("select registrar_accion('inicio de sesion')");
  });
}

export async function registrarSalida(id: string) {
  await conUsuario(id, async (db) => {
    await db.query("select registrar_accion('cierre de sesion')");
  });
}
