// Servicio: estadísticas de la pantalla de inicio
import * as repo from './estadisticas.repository';

interface Actor {
  id: string;
  rol: string;
}

export async function inicio(actor: Actor, anio: number) {
  // Administrador y Despacho ven toda la Subalcaldía; los demás, solo lo suyo
  const todo = actor.rol === 'Administrador' || actor.rol === 'Despacho';
  const [actividad, porTipo, primero] = await Promise.all([
    repo.actividadPorDia(actor.rol === 'Administrador' ? null : actor.id, anio),
    repo.hojasPorTipo(todo ? null : actor.id, anio),
    repo.primerAnio(),
  ]);

  const actual = new Date().getFullYear();
  const anios: number[] = [];
  for (let a = actual; a >= Math.min(primero ?? actual, actual); a--) {
    anios.push(a);
  }

  return {
    anio,
    anios,
    alcance: todo ? 'subalcaldia' : 'personal',
    actividad,
    totalActividad: actividad.reduce((suma, d) => suma + d.total, 0),
    porTipo,
    totalHojas: porTipo.reduce((suma, t) => suma + t.total, 0),
  };
}
