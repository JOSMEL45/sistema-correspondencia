// Servicio: reportes de gestión e historial de auditoría
import { HttpError } from '../../shared/http-error';
import { misUnidades } from '../busqueda/busqueda.repository';
import * as repo from './reportes.repository';
import { FiltroHistorial, Periodo } from './reportes.schema';

interface Actor {
  id: string;
  rol: string;
  idUnidad: number;
}

const POR_PAGINA = 50;

function revisarPeriodo(desde: string, hasta: string) {
  if (desde > hasta) {
    throw new HttpError(400, 'La fecha "desde" no puede ser posterior a la fecha "hasta"');
  }
}

// El jefe ve solo su unidad y sus áreas de apoyo; Despacho y el Administrador, todas
async function alcance(actor: Actor, idUnidad: number): Promise<number[] | null> {
  if (actor.rol === 'Jefe de unidad') {
    const propias = await misUnidades(actor.idUnidad, true);
    if (idUnidad && !propias.includes(idUnidad)) {
      throw new HttpError(403, 'Solo puede ver los reportes de su unidad');
    }
    return idUnidad ? [idUnidad] : propias;
  }
  return idUnidad ? [idUnidad] : null;
}

export async function opciones(actor: Actor) {
  const todas = await repo.unidades();
  const propias = actor.rol === 'Jefe de unidad' ? await misUnidades(actor.idUnidad, true) : null;
  return {
    unidades: propias ? todas.filter((u) => propias.includes(u.id)) : todas,
    acciones: actor.rol === 'Administrador' ? await repo.acciones() : [],
    verHistorial: actor.rol === 'Administrador',
  };
}

export async function resumen(actor: Actor, { desde, hasta, idUnidad }: Periodo) {
  revisarPeriodo(desde, hasta);
  const unidades = await alcance(actor, idUnidad);
  const [estados, tipos, porUnidad] = await Promise.all([
    repo.porEstado(desde, hasta, unidades),
    repo.porTipo(desde, hasta, unidades),
    repo.porUnidad(desde, hasta, unidades),
  ]);
  return { estados, tipos, porUnidad };
}

export async function incumplimientos(actor: Actor, { desde, hasta, idUnidad }: Periodo) {
  revisarPeriodo(desde, hasta);
  return { filas: await repo.incumplimientos(desde, hasta, await alcance(actor, idUnidad)) };
}

export async function historial(f: FiltroHistorial) {
  revisarPeriodo(f.desde, f.hasta);
  const r = await repo.historial(f.desde, f.hasta, f.texto, f.accion, POR_PAGINA, (f.pagina - 1) * POR_PAGINA);
  return { ...r, pagina: f.pagina, porPagina: POR_PAGINA };
}
