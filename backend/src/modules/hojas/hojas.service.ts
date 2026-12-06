// Servicio: reglas para crear y consultar hojas de ruta
import { randomUUID } from 'node:crypto';
import { conUsuario } from '../../config/database';
import { enlaceTemporal, quitarSubidas, subirArchivo } from '../../config/almacenamiento';
import { ArchivoRecibido, nombreLegible, tipoReal } from '../../shared/archivos';
import { HttpError } from '../../shared/http-error';
import { historial } from '../conclusiones/conclusiones.repository';
import { participo, ruta } from '../derivaciones/derivaciones.repository';
import * as repo from './hojas.repository';
import { DatosHoja, FiltroHojas, PESTANAS } from './hojas.schema';

const POR_PAGINA = 12;

function nombrePdf(archivo: ArchivoRecibido): string {
  return nombreLegible(archivo, 'documento.pdf');
}

export async function opciones(idUsuario: string) {
  const [tipos, remitente] = await Promise.all([
    repo.listarTipos(),
    repo.datosRemitente(idUsuario),
  ]);
  return { tipos, remitente };
}

export async function listar({ pestana, buscar, pagina, orden }: FiltroHojas) {
  const [resultado, porEstado] = await Promise.all([
    repo.listarHojas(
      PESTANAS[pestana as keyof typeof PESTANAS],
      buscar,
      POR_PAGINA,
      (pagina - 1) * POR_PAGINA,
      orden,
    ),
    repo.contarPorEstado(),
  ]);
  const conteos = Object.fromEntries(
    Object.entries(PESTANAS).map(([nombre, estados]) => [
      nombre,
      estados.reduce((suma, estado) => suma + (porEstado[estado] ?? 0), 0),
    ]),
  );
  return { ...resultado, conteos, pagina, porPagina: POR_PAGINA };
}

interface Lector {
  id: string;
  rol: string;
  esArchivo: boolean;
}

// Ven todo Despacho y el Administrador; los demás, solo las hojas que pasaron por ellos
export async function exigirAcceso(lector: Lector, id: number) {
  // El Archivista también necesita ver las hojas concluidas y archivadas
  if (lector.rol === 'Despacho' || lector.rol === 'Administrador' || lector.esArchivo) {
    return;
  }
  if (!(await participo(id, lector.id))) {
    throw new HttpError(404, 'Hoja de ruta no encontrada');
  }
}

export async function obtener(lector: Lector, id: number) {
  await exigirAcceso(lector, id);
  const [hoja, documentos, pasos, conclusiones] = await Promise.all([
    repo.obtenerHoja(id),
    repo.listarDocumentos(id),
    ruta(id),
    historial(id),
  ]);
  if (!hoja) {
    throw new HttpError(404, 'Hoja de ruta no encontrada');
  }
  return { ...hoja, documentos, ruta: pasos, conclusiones };
}

export type { ArchivoRecibido };

export async function crear(idUsuario: string, datos: DatosHoja, archivos: ArchivoRecibido[]) {
  const malo = archivos.find((a) => tipoReal(a) !== 'application/pdf');
  if (malo) {
    throw new HttpError(400, `"${nombrePdf(malo)}" no es un PDF válido`);
  }
  if (!(await repo.tipoActivo(datos.idTipoTramite))) {
    throw new HttpError(400, 'Seleccione un tipo de trámite válido');
  }

  // Primero se suben los archivos; si algo falla después, se quitan
  const anio = new Date().getFullYear();
  const subidas = await Promise.allSettled(
    archivos.map(async (archivo) => {
      const ruta = `hojas/${anio}/${randomUUID()}.pdf`;
      await subirArchivo(ruta, archivo.buffer, 'application/pdf');
      return { ruta, archivo };
    }),
  );
  const subidos = subidas.flatMap((s) => (s.status === 'fulfilled' ? [s.value] : []));

  try {
    const fallida = subidas.find((s) => s.status === 'rejected');
    if (fallida) {
      throw fallida.reason;
    }
    const remitente = await repo.datosRemitente(idUsuario);
    return await conUsuario(idUsuario, async (db) => {
      const hoja = await repo.insertarHoja(db, datos, remitente);
      for (const { ruta, archivo } of subidos) {
        await repo.insertarDocumento(db, hoja.id, nombrePdf(archivo), ruta, 'application/pdf', archivo.size);
      }
      return hoja;
    });
  } catch (fallo) {
    await quitarSubidas(subidos.map((s) => s.ruta)).catch(() => undefined);
    throw fallo;
  }
}

export async function anular(idUsuario: string, id: number, motivo: string) {
  await conUsuario(idUsuario, async (db) => {
    if (!(await repo.anularHoja(db, id, motivo))) {
      throw new HttpError(409, 'Solo se puede anular una hoja de ruta nueva (sin derivar)');
    }
  });
}

// Enlaces temporales de todas las fotos de respaldo (para ver e imprimir el seguimiento)
export async function verFotos(lector: Lector, idHoja: number) {
  await exigirAcceso(lector, idHoja);
  const fotos = await repo.listarFotos(idHoja);
  const enlaces = await Promise.all(
    fotos.map(async (f) => ({ idDerivacion: f.idDerivacion, url: await enlaceTemporal(f.ruta) })),
  );
  if (fotos.length > 0) {
    await conUsuario(lector.id, (db) => repo.registrarVistaFotos(db, idHoja));
  }
  return enlaces;
}

export async function verDocumento(lector: Lector, idHoja: number, idDocumento: number) {
  await exigirAcceso(lector, idHoja);
  const documento = await repo.obtenerDocumento(idHoja, idDocumento);
  if (!documento) {
    throw new HttpError(404, 'Archivo no encontrado');
  }
  const url = await enlaceTemporal(documento.ruta);
  // Queda registrado quién abrió el archivo
  await conUsuario(lector.id, (db) => repo.registrarVista(db, idHoja, documento.nombre));
  return { url };
}
