// Texto y color del contador de plazo (días hábiles)
export type Semaforo = 'verde' | 'amarillo' | 'rojo';

const DIA = 24 * 60 * 60;

export function duracion(segundos: number): string {
  const dias = Math.floor(segundos / DIA);
  const horas = Math.floor((segundos % DIA) / 3600);
  const minutos = Math.floor((segundos % 3600) / 60);
  if (dias > 0) {
    return `${dias} d ${horas} h`;
  }
  return horas > 0 ? `${horas} h ${minutos} min` : `${minutos} min`;
}

export interface Plazo {
  texto: string;
  semaforo: Semaforo;
}

// transcurridos: segundos desde que se cargó la bandeja
export function plazo(
  restantes: number,
  atraso: number,
  plazoDias: number,
  transcurridos: number,
): Plazo {
  const quedan = Math.max(0, restantes - transcurridos);
  if (quedan > 0) {
    // Amarillo cuando queda menos de la cuarta parte del plazo
    const semaforo = quedan < (plazoDias * DIA) / 4 ? 'amarillo' : 'verde';
    return { texto: `Quedan ${duracion(quedan)}`, semaforo };
  }
  const vencido = atraso + Math.max(0, transcurridos - restantes);
  return { texto: `Vencido hace ${duracion(vencido)}`, semaforo: 'rojo' };
}
