// Servicio: reglas para derivar, aceptar, rechazar, retractar y registrar retornos
import { randomUUID } from 'node:crypto';
import { PoolClient } from 'pg';
import { conUsuario } from '../../config/database';
import { quitarSubidas, subirArchivo } from '../../config/almacenamiento';
import { ArchivoRecibido, nombreLegible, tipoReal } from '../../shared/archivos';
import { HttpError } from '../../shared/http-error';
import { Destinatario, destinatarios } from './derivaciones.reglas';
import * as repo from './derivaciones.repository';
import { DatosDerivacion, PestanaBandeja } from './derivaciones.schema';

interface Actor {
  id: string;
  rol: string;
}

const SIN_PODER = 'No tiene esta hoja de ruta en su poder';

// Siempre se bloquea primero la hoja y después el paso, para que dos acciones no se crucen
async function bloquearPaso(db: PoolClient, id: number) {
  const idHoja = await repo.hojaDeDerivacion(db, id);
  if (idHoja) {
    await repo.bloquearHoja(db, idHoja);
  }
  return repo.bloquearDerivacion(db, id);
}

async function misDestinatarios(actor: Actor): Promise<Destinatario[]> {
  const todos = await repo.personasActivas();
  const yo = todos.find((p) => p.id === actor.id);
  return yo ? destinatarios(yo, todos) : [];
}

export async function opciones(actor: Actor, idHoja: number) {
  const [hoja, lista, proveidos] = await Promise.all([
    repo.resumenHoja(idHoja),
    misDestinatarios(actor),
    repo.listarProveidos(),
  ]);
  if (!hoja) {
    throw new HttpError(404, 'Hoja de ruta no encontrada');
  }
  return {
    hoja,
    destinatarios: lista,
    proveidos,
    puedeExterna: actor.rol === 'Despacho',
  };
}

export async function bandeja(idUsuario: string, pestana: PestanaBandeja) {
  const [filas, conteos] = await Promise.all([
    repo.bandeja(idUsuario, pestana),
    repo.conteos(idUsuario),
  ]);
  return { filas, conteos };
}

// Revisa que la persona tenga la hoja y devuelve su paso actual (si lo tiene)
async function exigirPoder(db: PoolClient, actor: Actor, idHoja: number): Promise<number | null> {
  const estadoHoja = await repo.bloquearHoja(db, idHoja);
  if (!estadoHoja) {
    throw new HttpError(404, 'Hoja de ruta no encontrada');
  }
  const activa = await repo.derivacionActiva(db, idHoja);
  if (activa) {
    if (activa.estado === 'recibida' && activa.idDestino === actor.id) {
      return activa.id;
    }
    throw new HttpError(409, activa.estado === 'derivada'
      ? 'La hoja de ruta todavía no fue aceptada por el destinatario'
      : SIN_PODER);
  }
  // Sin paso activo: la hoja está en Despacho (nueva o de vuelta de la Central)
  if (actor.rol === 'Despacho' && (estadoHoja === 'creada' || estadoHoja === 'en_curso')) {
    return null;
  }
  throw new HttpError(409, SIN_PODER);
}

interface Subida {
  ruta: string;
  archivo: ArchivoRecibido;
  tipo: string;
}

export async function derivar(
  actor: Actor,
  d: DatosDerivacion,
  foto: ArchivoRecibido | undefined,
  pdfs: ArchivoRecibido[],
) {
  // Revisiones que no necesitan la base de datos
  if (!foto) {
    throw new HttpError(400, 'Adjunte la foto de la hoja de ruta física');
  }
  const tipoFoto = tipoReal(foto);
  if (tipoFoto !== 'image/jpeg' && tipoFoto !== 'image/png') {
    throw new HttpError(400, 'La foto debe ser una imagen JPG o PNG');
  }
  const malo = pdfs.find((a) => tipoReal(a) !== 'application/pdf');
  if (malo) {
    throw new HttpError(400, `"${nombreLegible(malo, 'archivo')}" no es un PDF válido`);
  }
  if (d.tipo === 'externa') {
    if (actor.rol !== 'Despacho') {
      throw new HttpError(403, 'Solo Despacho puede enviar a una instancia externa');
    }
    if (d.destinoExterno.length < 3) {
      throw new HttpError(400, 'Escriba a qué instancia externa se envía');
    }
  } else if (!(await misDestinatarios(actor)).some((p) => p.id === d.idDestino)) {
    throw new HttpError(403, 'No puede derivar a ese destinatario');
  }

  // Se suben los archivos; si algo falla después, se quitan
  const anio = new Date().getFullYear();
  const porSubir: Subida[] = [
    { ruta: `respaldos/${anio}/${randomUUID()}.${tipoFoto === 'image/png' ? 'png' : 'jpg'}`, archivo: foto, tipo: tipoFoto },
    ...pdfs.map((archivo) => ({ ruta: `hojas/${anio}/${randomUUID()}.pdf`, archivo, tipo: 'application/pdf' })),
  ];
  const resultados = await Promise.allSettled(
    porSubir.map(async (s) => {
      await subirArchivo(s.ruta, s.archivo.buffer, s.tipo);
      return s;
    }),
  );
  const subidos = resultados.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []));

  try {
    const fallida = resultados.find((r) => r.status === 'rejected');
    if (fallida) {
      throw fallida.reason;
    }
    return await conUsuario(actor.id, async (db) => {
      const miPaso = await exigirPoder(db, actor, d.idHoja);
      if (miPaso) {
        await repo.cambiarEstado(db, miPaso, 'atendida');
      }
      const nueva = await repo.insertarDerivacion(db, d);
      for (const s of subidos) {
        const esFoto = s.archivo === foto;
        await repo.insertarArchivo(
          db,
          d.idHoja,
          nueva.id,
          esFoto ? 'respaldo' : 'documento',
          esFoto ? `Foto paso ${nueva.nroPaso}` : nombreLegible(s.archivo, 'documento.pdf'),
          s.ruta,
          s.tipo,
          s.archivo.size,
        );
      }
      await repo.cambiarEstadoHoja(db, d.idHoja, d.tipo === 'externa' ? 'en_pausa' : 'en_curso');
      return nueva;
    });
  } catch (fallo) {
    await quitarSubidas(subidos.map((s) => s.ruta)).catch(() => undefined);
    throw fallo;
  }
}

export async function aceptar(idUsuario: string, ids: number[]) {
  const aceptadas = await conUsuario(idUsuario, (db) => repo.aceptar(db, ids, idUsuario));
  if (aceptadas === 0) {
    throw new HttpError(409, 'No hay hojas pendientes de aceptar con esa selección');
  }
  return { aceptadas, omitidas: ids.length - aceptadas };
}

export async function rechazar(idUsuario: string, id: number, motivo: string) {
  await conUsuario(idUsuario, async (db) => {
    const paso = await bloquearPaso(db, id);
    if (!paso || paso.idDestino !== idUsuario || paso.estado !== 'derivada') {
      throw new HttpError(409, 'Solo puede rechazar una hoja que le derivaron y aún no aceptó');
    }
    await repo.rechazar(db, id, motivo);
    await repo.devolverAlRemitente(db, paso.idHoja, paso.idOrigen);
  });
}

export async function retractar(idUsuario: string, id: number, motivo: string) {
  await conUsuario(idUsuario, async (db) => {
    const paso = await bloquearPaso(db, id);
    if (!paso || paso.idOrigen !== idUsuario || paso.estado !== 'derivada') {
      throw new HttpError(409, 'Solo puede retractar una derivación suya que aún no fue aceptada');
    }
    await repo.retractar(db, id, motivo);
    await repo.devolverAlRemitente(db, paso.idHoja, paso.idOrigen);
  });
}

export async function registrarRetorno(idUsuario: string, id: number, observacion: string) {
  await conUsuario(idUsuario, async (db) => {
    const paso = await bloquearPaso(db, id);
    if (!paso || paso.estado !== 'externa') {
      throw new HttpError(409, 'Esa hoja de ruta no está en una instancia externa');
    }
    await repo.registrarRetorno(db, id, observacion);
    await repo.cambiarEstadoHoja(db, paso.idHoja, 'en_curso');
  });
}
