// Recuerda por unos segundos las sesiones ya verificadas, para no consultar en cada pantalla
import { createHash } from 'node:crypto';

const DURACION_MS = 15_000;

interface Guardado<T> {
  idUsuario: string;
  valor: T;
  hasta: number;
}

const sesiones = new Map<string, Guardado<unknown>>();

function huella(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function leerSesion<T>(token: string): T | null {
  const clave = huella(token);
  const guardado = sesiones.get(clave);
  if (guardado && guardado.hasta > Date.now()) {
    return guardado.valor as T;
  }
  sesiones.delete(clave);
  return null;
}

// expiraEn: segundos (campo exp del token)
export function guardarSesion<T>(token: string, idUsuario: string, valor: T, expiraEn: number) {
  const ahora = Date.now();
  if (sesiones.size > 500) {
    for (const [clave, guardado] of sesiones) {
      if (guardado.hasta <= ahora) {
        sesiones.delete(clave);
      }
    }
  }
  const hasta = Math.min(ahora + DURACION_MS, expiraEn * 1000);
  sesiones.set(huella(token), { idUsuario, valor, hasta });
}

export function olvidarToken(token: string) {
  sesiones.delete(huella(token));
}

// Se usa cuando cambian los datos, el estado o la contraseña de un usuario
export function olvidarUsuario(idUsuario: string) {
  for (const [clave, guardado] of sesiones) {
    if (guardado.idUsuario === idUsuario) {
      sesiones.delete(clave);
    }
  }
}
