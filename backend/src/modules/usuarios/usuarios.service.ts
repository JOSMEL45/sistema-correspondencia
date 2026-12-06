// Servicio: reglas para registrar y administrar usuarios
import { conUsuario } from '../../config/database';
import { clienteAdmin } from '../../config/supabase';
import { olvidarUsuario } from '../../shared/cache-sesiones';
import { DOMINIO } from '../../shared/dominio';
import { HttpError } from '../../shared/http-error';
import { Actor, ROLES, puedeAdministrar, unidadesPermitidas } from './usuarios.reglas';
import * as repo from './usuarios.repository';
import { DatosPersona, DatosUsuarioNuevo, Filtro } from './usuarios.schema';

const POR_PAGINA = 10;
const JEFE_REPETIDO = 'La unidad ya tiene un jefe habilitado. Deshabilítelo primero';

export async function opciones(actor: Actor) {
  const [unidades, cargos] = await Promise.all([repo.listarUnidades(), repo.listarCargos()]);
  const roles = ROLES.map((nombre) => ({
    nombre,
    unidades: unidadesPermitidas(actor, nombre, unidades).map((u) => ({
      id: u.id,
      nombre: u.nombre,
      cargos: cargos.filter((c) => c.idUnidad === u.id).map((c) => c.nombre),
    })),
  })).filter((rol) => rol.unidades.length > 0);
  return { roles };
}

export async function listar(actor: Actor, { buscar, pagina }: Filtro) {
  const alcance =
    actor.rol === 'Administrador'
      ? null
      : unidadesPermitidas(actor, 'Tecnico', await repo.listarUnidades()).map((u) => u.id);
  const resultado = await repo.listarUsuarios(alcance, buscar, POR_PAGINA, (pagina - 1) * POR_PAGINA);
  return { ...resultado, pagina, porPagina: POR_PAGINA };
}

export async function obtener(actor: Actor, id: string) {
  const [usuario, unidades] = await Promise.all([repo.obtenerUsuario(id), repo.listarUnidades()]);
  // Si no le corresponde, se responde igual que si no existiera
  if (!usuario || !puedeAdministrar(actor, usuario, unidades)) {
    throw new HttpError(404, 'Usuario no encontrado');
  }
  return usuario;
}

async function exigirUnidadPermitida(actor: Actor, rol: string, idUnidad: number) {
  const unidades = await repo.listarUnidades();
  if (!unidadesPermitidas(actor, rol, unidades).some((u) => u.id === idUnidad)) {
    throw new HttpError(403, 'No puede registrar ese rol en esa unidad');
  }
}

export async function crear(actor: Actor, datos: DatosUsuarioNuevo) {
  await exigirUnidadPermitida(actor, datos.rol, datos.idUnidad);
  if (await repo.existeNombreUsuario(datos.usuario)) {
    throw new HttpError(409, 'Ese nombre de usuario ya existe');
  }

  const { data, error } = await clienteAdmin.auth.admin.createUser({
    email: datos.usuario + DOMINIO,
    password: datos.contrasena,
    email_confirm: true,
  });
  if (error?.code === 'email_exists') {
    throw new HttpError(409, 'Ese nombre de usuario ya existe');
  }
  if (error || !data.user) {
    throw error ?? new Error('Supabase no creó el usuario');
  }
  const id = data.user.id;

  try {
    await conUsuario(actor.id, async (db) => {
      if (datos.rol === 'Jefe de unidad' && (await repo.hayOtroJefe(db, datos.idUnidad, id))) {
        throw new HttpError(409, JEFE_REPETIDO);
      }
      await repo.insertarUsuario(db, id, datos.usuario, datos.rol, datos);
      if (datos.rol === 'Jefe de unidad') {
        await repo.asignarJefe(db, datos.idUnidad, id);
      }
    });
  } catch (fallo) {
    // Si no se pudo guardar, se elimina la cuenta recién creada
    await clienteAdmin.auth.admin.deleteUser(id);
    throw fallo;
  }
  return repo.obtenerUsuario(id);
}

export async function modificar(actor: Actor, id: string, datos: DatosPersona) {
  const usuario = await obtener(actor, id);
  const cambiaUnidad = datos.idUnidad !== usuario.idUnidad;
  if (cambiaUnidad) {
    if (usuario.rol !== 'Tecnico') {
      throw new HttpError(409, 'Solo se puede cambiar de unidad a un técnico');
    }
    await exigirUnidadPermitida(actor, usuario.rol, datos.idUnidad);
  }
  await conUsuario(actor.id, async (db) => {
    if (cambiaUnidad && (await repo.tienePendientes(db, id))) {
      throw new HttpError(409, 'No se puede cambiar de unidad: tiene hojas de ruta pendientes');
    }
    await repo.actualizarPersona(db, id, datos);
  });
  olvidarUsuario(id);
  return repo.obtenerUsuario(id);
}

export async function cambiarEstado(actor: Actor, id: string, activo: boolean) {
  if (id === actor.id) {
    throw new HttpError(409, 'No puede cambiar el estado de su propio usuario');
  }
  const usuario = await obtener(actor, id);
  const esJefe = usuario.rol === 'Jefe de unidad';
  await conUsuario(actor.id, async (db) => {
    if (activo && esJefe && (await repo.hayOtroJefe(db, usuario.idUnidad, id))) {
      throw new HttpError(409, JEFE_REPETIDO);
    }
    // La base de datos impide deshabilitar a quien tiene hojas pendientes
    await repo.cambiarActivo(db, id, activo);
    if (!activo) {
      await repo.quitarJefatura(db, id);
    } else if (esJefe) {
      await repo.asignarJefe(db, usuario.idUnidad, id);
    }
  });
  olvidarUsuario(id);
  return repo.obtenerUsuario(id);
}

export async function restablecerContrasena(actor: Actor, id: string, contrasena: string) {
  if (id === actor.id) {
    throw new HttpError(409, 'Para su propia contraseña use "Cambiar contraseña"');
  }
  const usuario = await obtener(actor, id);
  await conUsuario(actor.id, async (db) => {
    await repo.marcarCambioDeContrasena(db, id, true);
    await db.query(
      "select registrar_accion('restablecer contraseña', null, jsonb_build_object('usuario', $1::text))",
      [usuario.nombreUsuario],
    );
    const { error } = await clienteAdmin.auth.admin.updateUserById(id, { password: contrasena });
    if (error) {
      throw error;
    }
  });
  olvidarUsuario(id);
}
