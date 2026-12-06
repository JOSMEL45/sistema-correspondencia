// Servicio: pendientes y alertas preventivas para cumplir los plazos
import { misUnidades } from '../busqueda/busqueda.repository';
import { conteos as conteosConclusiones } from '../conclusiones/conclusiones.repository';
import * as repo from './alertas.repository';

interface Actor {
  id: string;
  rol: string;
  idUnidad: number;
  esArchivo: boolean;
}

const DIA = 24 * 60 * 60;

type Situacion = 'a_tiempo' | 'por_vencer' | 'vencida';

// Por vencer: queda menos de la cuarta parte del plazo (el mismo criterio del color amarillo)
function situacion(p: { segundosRestantes: number; segundosAtraso: number; plazoDias: number }): Situacion {
  if (p.segundosRestantes <= 0 && p.segundosAtraso > 0) {
    return 'vencida';
  }
  return p.segundosRestantes < (p.plazoDias * DIA) / 4 ? 'por_vencer' : 'a_tiempo';
}

export async function alertas(actor: Actor) {
  const esJefe = actor.rol === 'Jefe de unidad';
  const [unidades, conteos] = await Promise.all([
    esJefe ? misUnidades(actor.idUnidad, true) : Promise.resolve([]),
    conteosConclusiones(actor.id),
  ]);
  const pasos = await repo.pasosPendientes(actor.id, unidades);

  // Las propias se muestran siempre (son los pendientes); las enviadas y las del equipo,
  // solo cuando están por vencer o vencidas
  const items = pasos
    .map((p) => ({ ...p, situacion: situacion(p) }))
    .filter((p) => p.grupo === 'mias' || p.situacion !== 'a_tiempo');

  const mias = items.filter((i) => i.grupo === 'mias');
  const contar = (grupo: string, sit: Situacion) =>
    items.filter((i) => i.grupo === grupo && i.situacion === sit).length;

  return {
    items,
    resumen: {
      porAceptar: mias.filter((i) => i.estado === 'derivada').length,
      porAtender: mias.filter((i) => i.estado === 'recibida').length,
      vencidas: contar('mias', 'vencida'),
      porVencer: contar('mias', 'por_vencer'),
      enviadasVencidas: contar('enviadas', 'vencida'),
      equipoVencidas: contar('equipo', 'vencida'),
      porVerificar: actor.rol === 'Despacho' ? conteos.por_verificar : 0,
      porArchivar: actor.rol === 'Tecnico' && actor.esArchivo ? conteos.por_archivar : 0,
    },
  };
}
