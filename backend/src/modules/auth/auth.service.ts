// Servicio: reglas del inicio de sesión
import { conUsuario } from '../../config/database';
import { clienteAdmin, clientePublico, clienteVerificador } from '../../config/supabase';
import { guardarSesion, leerSesion, olvidarToken, olvidarUsuario } from '../../shared/cache-sesiones';
import { DOMINIO } from '../../shared/dominio';
import { HttpError } from '../../shared/http-error';
import { marcarCambioDeContrasena } from '../usuarios/usuarios.repository';
import {
  Usuario,
  buscarUsuarioConSesion,
  buscarUsuarioPorId,
  registrarIngreso,
  registrarSalida,
} from './auth.repository';
import { DatosCambio, DatosLogin } from './auth.schema';

export async function iniciarSesion({ usuario, contrasena }: DatosLogin) {
  const { data, error } = await clientePublico().auth.signInWithPassword({
    email: usuario + DOMINIO,
    password: contrasena,
  });
  if (error?.code === 'invalid_credentials') {
    throw new HttpError(401, 'Usuario o contraseña incorrectos');
  }
  if (error || !data.session) {
    throw error ?? new Error('Supabase no devolvió una sesión');
  }

  const perfil = exigirHabilitado(await buscarUsuarioPorId(data.user.id));
  await registrarIngreso(perfil.id);

  return {
    token: data.session.access_token,
    tokenRenovacion: data.session.refresh_token,
    expiraEn: data.session.expires_at,
    usuario: perfil,
  };
}

const SESION_INVALIDA = 'La sesión no es válida o expiró';

// Si la base de datos no deja leer auth.sessions, se consulta a Supabase Auth
let leerSesionesEnBase = true;

function exigirHabilitado(usuario: Usuario | null): Usuario {
  if (!usuario || !usuario.activo) {
    throw new HttpError(403, 'El usuario no está habilitado');
  }
  return usuario;
}

export async function obtenerSesion(token: string): Promise<Usuario> {
  const recordado = leerSesion<Usuario>(token);
  if (recordado) {
    return recordado;
  }

  // Revisa la firma del token sin viajar a Supabase (si el proyecto usa claves asimétricas)
  const { data, error } = await clienteVerificador.auth.getClaims(token);
  const claims = data?.claims as { sub?: string; session_id?: string; exp?: number } | undefined;
  if (error || !claims?.sub || !claims.session_id || !claims.exp) {
    throw new HttpError(401, SESION_INVALIDA);
  }

  let usuario: Usuario | null = null;
  if (leerSesionesEnBase) {
    try {
      const encontrado = await buscarUsuarioConSesion(claims.sub, claims.session_id);
      if (encontrado && !encontrado.sesionVigente) {
        throw new HttpError(401, SESION_INVALIDA);
      }
      usuario = encontrado?.usuario ?? null;
    } catch (fallo) {
      if ((fallo as { code?: string }).code !== '42501') {
        throw fallo;
      }
      console.warn('Sin permiso para leer auth.sessions: se verificará con Supabase Auth');
      leerSesionesEnBase = false;
    }
  }
  if (!leerSesionesEnBase) {
    const respuesta = await clientePublico().auth.getUser(token);
    if (respuesta.error || !respuesta.data.user) {
      throw new HttpError(401, SESION_INVALIDA);
    }
    usuario = await buscarUsuarioPorId(claims.sub);
  }

  const habilitado = exigirHabilitado(usuario);
  guardarSesion(token, habilitado.id, habilitado, claims.exp);
  return habilitado;
}

export async function cerrarSesion(idUsuario: string, token: string) {
  olvidarToken(token);
  await registrarSalida(idUsuario);
  const { error } = await clienteAdmin.auth.admin.signOut(token, 'local');
  if (error) {
    throw error;
  }
}

export async function cambiarContrasena(
  idUsuario: string,
  nombreUsuario: string,
  { actual, nueva }: DatosCambio,
) {
  if (actual === nueva) {
    throw new HttpError(400, 'La contraseña nueva debe ser distinta de la actual');
  }
  const email = nombreUsuario + DOMINIO;
  const comprobacion = await clientePublico().auth.signInWithPassword({ email, password: actual });
  if (comprobacion.error?.code === 'invalid_credentials') {
    throw new HttpError(400, 'La contraseña actual no es correcta');
  }
  if (comprobacion.error) {
    throw comprobacion.error;
  }

  await conUsuario(idUsuario, async (db) => {
    await marcarCambioDeContrasena(db, idUsuario, false);
    await db.query("select registrar_accion('cambio de contraseña')");
    const { error } = await clienteAdmin.auth.admin.updateUserById(idUsuario, { password: nueva });
    if (error) {
      throw error;
    }
  });
  olvidarUsuario(idUsuario);

  // El cambio cierra las sesiones anteriores: se abre una nueva
  return iniciarSesion({ usuario: nombreUsuario, contrasena: nueva });
}
