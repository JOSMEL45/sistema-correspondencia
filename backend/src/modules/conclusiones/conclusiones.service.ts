// Servicio: concluir (jefe), archivar y desconcluir (archivista)
import { randomUUID } from 'node:crypto';
import { PoolClient } from 'pg';
import { conUsuario } from '../../config/database';
import { quitarSubidas, subirArchivo } from '../../config/almacenamiento';
import { ArchivoRecibido, tipoReal } from '../../shared/archivos';
import { HttpError } from '../../shared/http-error';
import * as deriv from '../derivaciones/derivaciones.repository';
import * as repo from './conclusiones.repository';
import { DatosDesconclusion, PestanaConclusion } from './conclusiones.schema';

interface Actor {
  id: string;
  rol: string;
  esArchivo: boolean;
}

const esArchivista = (a: Actor) => a.rol === 'Tecnico' && a.esArchivo;

export async function listar(actor: Actor, pestana: PestanaConclusion) {
  if (pestana === 'por_verificar' && actor.rol !== 'Despacho') {
    throw new HttpError(403, 'Solo Despacho verifica las hojas concluidas');
  }
  if ((pestana === 'por_archivar' || pestana === 'archivados') && !esArchivista(actor)) {
    throw new HttpError(403, 'Solo el Archivista ve esta lista');
  }
  const [filas, conteos] = await Promise.all([
    repo.listar(pestana, actor.id),
    repo.conteos(actor.id),
  ]);
  return { filas, conteos };
}

// Concluyen el jefe de unidad y Despacho. Si concluye Despacho, ya está verificada:
// pasa directo al Archivista.
export async function concluir(actor: Actor, idHoja: number, motivo: string) {
  await conUsuario(actor.id, async (db) => {
    const estado = await deriv.bloquearHoja(db, idHoja);
    if (!estado) {
      throw new HttpError(404, 'Hoja de ruta no encontrada');
    }
    const activa = await deriv.derivacionActiva(db, idHoja);
    let idPaso: number | null = null;
    if (activa?.estado === 'recibida' && activa.idDestino === actor.id) {
      await deriv.cambiarEstado(db, activa.id, 'concluida');
      idPaso = activa.id;
    } else if (!activa && actor.rol === 'Despacho' && estado === 'en_curso') {
      // Hoja en Despacho sin paso activo (volvió de la Central o fue desconcluida)
      idPaso = await repo.ultimaDerivacion(db, idHoja);
    }
    if (!idPaso) {
      throw new HttpError(
        409,
        estado === 'creada'
          ? 'Una hoja nueva debe derivarse al menos una vez antes de concluirse'
          : 'Solo puede concluir una hoja de ruta que tiene en su poder',
      );
    }
    await repo.insertarConclusion(db, idHoja, idPaso, motivo);
    await deriv.cambiarEstadoHoja(db, idHoja, 'concluida');
    if (actor.rol === 'Despacho') {
      const idConclusion = await repo.conclusionVigente(db, idHoja);
      if (idConclusion) {
        await repo.enviarArchivo(db, idHoja, idConclusion);
      }
    }
  });
}

// Despacho revisa la hoja concluida y la envía al Archivista
export async function enviarArchivo(idUsuario: string, idHoja: number) {
  await conUsuario(idUsuario, async (db) => {
    const estado = await deriv.bloquearHoja(db, idHoja);
    if (estado !== 'concluida') {
      throw new HttpError(409, 'Solo se envía a Archivo una hoja concluida');
    }
    const idConclusion = await repo.conclusionVigente(db, idHoja);
    if (!idConclusion) {
      throw new HttpError(409, 'La hoja no tiene una conclusión vigente');
    }
    if (await repo.fueEnviada(db, idConclusion)) {
      throw new HttpError(409, 'La hoja ya fue enviada a Archivo');
    }
    await repo.enviarArchivo(db, idHoja, idConclusion);
  });
}

export async function archivar(idUsuario: string, idHoja: number, fojas: number, observacion: string) {
  await conUsuario(idUsuario, async (db) => {
    const estado = await deriv.bloquearHoja(db, idHoja);
    if (estado !== 'concluida') {
      throw new HttpError(409, 'Solo se archiva una hoja de ruta concluida');
    }
    const idConclusion = await repo.conclusionVigente(db, idHoja);
    if (!idConclusion) {
      throw new HttpError(409, 'La hoja no tiene una conclusión vigente');
    }
    if (!(await repo.fueEnviada(db, idConclusion))) {
      throw new HttpError(409, 'Despacho todavía no envió esta hoja a Archivo');
    }
    await repo.insertarArchivo(db, idHoja, idConclusion, fojas, observacion);
    await deriv.cambiarEstadoHoja(db, idHoja, 'archivada');
  });
}

export async function opcionesDesconclusion(idHoja: number) {
  const [hoja, destinatarios, proveidos] = await Promise.all([
    deriv.resumenHoja(idHoja),
    repo.personalDespacho(),
    deriv.listarProveidos(),
  ]);
  if (!hoja) {
    throw new HttpError(404, 'Hoja de ruta no encontrada');
  }
  return { hoja, destinatarios, proveidos, puedeExterna: false };
}

// Saca la hoja de la conclusión (y del archivo, si ya estaba archivada)
async function reabrir(db: PoolClient, idHoja: number, motivo: string) {
  const estado = await deriv.bloquearHoja(db, idHoja);
  if (estado !== 'concluida' && estado !== 'archivada') {
    throw new HttpError(409, 'Solo se desconcluye una hoja concluida o archivada');
  }
  const idConclusion = await repo.conclusionVigente(db, idHoja);
  if (!idConclusion) {
    throw new HttpError(409, 'La hoja no tiene una conclusión vigente');
  }
  if (estado === 'archivada') {
    await repo.sacarDelArchivo(db, idHoja);
  }
  await repo.desconcluir(db, idConclusion, motivo);
  // Se reabre antes de derivar: la base de datos no deja derivar hojas concluidas
  await deriv.cambiarEstadoHoja(db, idHoja, 'en_curso');
}

// Despacho desconcluye para dar continuidad: la hoja queda En proceso en Despacho
export async function desconcluirEnDespacho(idUsuario: string, idHoja: number, motivo: string) {
  await conUsuario(idUsuario, (db) => reabrir(db, idHoja, motivo));
}

// Archivista: desconcluye y remite la hoja a Despacho con la foto
export async function desconcluir(
  idUsuario: string,
  d: DatosDesconclusion,
  foto: ArchivoRecibido | undefined,
) {
  if (!foto) {
    throw new HttpError(400, 'Adjunte la foto de la hoja de ruta física');
  }
  const tipoFoto = tipoReal(foto);
  if (tipoFoto !== 'image/jpeg' && tipoFoto !== 'image/png') {
    throw new HttpError(400, 'La foto debe ser una imagen JPG o PNG');
  }
  if (!(await repo.despachoActivo(d.idDestino))) {
    throw new HttpError(400, 'Seleccione a una persona de Despacho');
  }

  const ruta = `respaldos/${new Date().getFullYear()}/${randomUUID()}.${tipoFoto === 'image/png' ? 'png' : 'jpg'}`;
  await subirArchivo(ruta, foto.buffer, tipoFoto);
  try {
    await conUsuario(idUsuario, async (db) => {
      await reabrir(db, d.idHoja, d.motivo);
      const nueva = await deriv.insertarDerivacion(db, {
        ...d,
        tipo: 'interna',
        destinoExterno: '',
      });
      await deriv.insertarArchivo(
        db,
        d.idHoja,
        nueva.id,
        'respaldo',
        `Foto paso ${nueva.nroPaso} (desconclusión)`,
        ruta,
        tipoFoto,
        foto.size,
      );
    });
  } catch (fallo) {
    await quitarSubidas([ruta]).catch(() => undefined);
    throw fallo;
  }
}
