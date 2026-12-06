// Servicio: dónde está una hoja de ruta y búsqueda con filtros
import { HttpError } from '../../shared/http-error';
import { listarTipos } from '../hojas/hojas.repository';
import { participo } from '../derivaciones/derivaciones.repository';
import * as repo from './busqueda.repository';
import { Filtros } from './busqueda.schema';

interface Actor {
  id: string;
  rol: string;
  idUnidad: number;
  esArchivo: boolean;
}

const POR_PAGINA = 15;

// Despacho, el Administrador y el Archivista ven todas las hojas
const veTodo = (a: Actor) =>
  a.rol === 'Despacho' || a.rol === 'Administrador' || (a.rol === 'Tecnico' && a.esArchivo);

interface Ubicacion {
  situacion: string;
  lugar: string;
  persona: { nombre: string; cargo: string; unidad: string; celular: string | null } | null;
  desde: string | null;
  limite: string | null;
  plazoDias: number | null;
  segundosRestantes: number | null;
  segundosAtraso: number | null;
  segundosEnPausa: number | null;
}

async function ubicar(hoja: { id: number; estado: string; fechaIngreso: string; creador: Ubicacion['persona'] }) {
  const base: Ubicacion = {
    situacion: '',
    lugar: '',
    persona: null,
    desde: null,
    limite: null,
    plazoDias: null,
    segundosRestantes: null,
    segundosAtraso: null,
    segundosEnPausa: null,
  };

  if (hoja.estado === 'anulada') {
    return { ...base, situacion: 'Anulada', lugar: 'Sin trámite' };
  }
  if (hoja.estado === 'creada') {
    return {
      ...base,
      situacion: 'Nueva, todavía sin derivar',
      lugar: 'Despacho',
      persona: hoja.creador,
      desde: hoja.fechaIngreso,
    };
  }
  if (hoja.estado === 'concluida' || hoja.estado === 'archivada') {
    const c = await repo.conclusionActual(hoja.id);
    if (hoja.estado === 'archivada') {
      return {
        ...base,
        situacion: `Archivada (${c?.fojas ?? '?'} fojas)`,
        lugar: 'Archivo',
        persona: c?.archivista ?? null,
        desde: c?.fechaArchivo ?? null,
      };
    }
    return c?.fechaEnvio
      ? { ...base, situacion: 'Concluida, pendiente de archivar', lugar: 'Archivo', desde: c.fechaEnvio }
      : { ...base, situacion: 'Concluida, por verificar en Despacho', lugar: 'Despacho', desde: c?.fecha ?? null };
  }

  const paso = await repo.pasoActivo(hoja.id);
  if (!paso) {
    // Volvió de la Central o fue desconcluida: está en Despacho para continuar
    return {
      ...base,
      situacion: 'En Despacho para continuar el trámite',
      lugar: 'Despacho',
      desde: await repo.ultimoMovimiento(hoja.id),
    };
  }
  if (paso.estado === 'externa') {
    return {
      ...base,
      situacion: 'En pausa: enviada a una instancia externa',
      lugar: paso.destinoExterno,
      desde: paso.fechaEnvio,
      segundosEnPausa: paso.segundosEnPausa,
    };
  }
  const recibida = paso.estado === 'recibida';
  return {
    ...base,
    situacion: recibida ? 'En poder de' : 'En camino (sin aceptar)',
    lugar: paso.persona?.unidad ?? '',
    persona: paso.persona,
    desde: recibida ? paso.fechaRespuesta : paso.fechaEnvio,
    limite: paso.limite,
    plazoDias: paso.plazoDias,
    segundosRestantes: paso.segundosRestantes,
    segundosAtraso: paso.segundosAtraso,
  };
}

// Cualquier usuario puede saber dónde está una hoja por su código
export async function porCodigo(actor: Actor, codigo: string) {
  const hoja = await repo.hojaPorCodigo(codigo);
  if (!hoja) {
    throw new HttpError(404, `No existe una hoja de ruta con el código ${codigo}`);
  }
  const [ubicacion, ruta, participa] = await Promise.all([
    ubicar(hoja),
    repo.resumenRuta(hoja.id),
    veTodo(actor) ? Promise.resolve(true) : participo(hoja.id, actor.id),
  ]);
  const { creador: _creador, ...datos } = hoja;
  return { hoja: datos, ubicacion, ruta, puedeVerDetalle: participa };
}

export async function opciones() {
  return { tipos: await listarTipos() };
}

export async function buscar(actor: Actor, filtros: Filtros) {
  if (filtros.desde && filtros.hasta && filtros.desde > filtros.hasta) {
    throw new HttpError(400, 'La fecha "desde" no puede ser posterior a la fecha "hasta"');
  }
  // Jefes y técnicos: solo las hojas que pasaron por ellos o por su unidad
  const unidades = veTodo(actor)
    ? null
    : await repo.misUnidades(actor.idUnidad, actor.rol === 'Jefe de unidad');
  const resultado = await repo.buscar(filtros, actor.id, unidades, POR_PAGINA);
  return { ...resultado, pagina: filtros.pagina, porPagina: POR_PAGINA, todas: unidades === null };
}
