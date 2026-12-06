// Reglas: quién puede registrar y administrar a quién
export const ROLES = ['Administrador', 'Despacho', 'Jefe de unidad', 'Tecnico'] as const;
export type Rol = (typeof ROLES)[number];

export interface Unidad {
  id: number;
  nombre: string;
  idPadre: number | null;
  esDespacho: boolean;
  activo: boolean;
}

export interface Actor {
  id: string;
  rol: string;
  idUnidad: number;
}

export function unidadesPermitidas(actor: Actor, rol: string, unidades: Unidad[]): Unidad[] {
  const activas = unidades.filter((u) => u.activo);
  if (actor.rol === 'Administrador') {
    if (rol === 'Administrador' || rol === 'Despacho') {
      return activas.filter((u) => u.esDespacho);
    }
    if (rol === 'Jefe de unidad') {
      return activas.filter((u) => u.idPadre === null && !u.esDespacho);
    }
    return activas.filter((u) => !u.esDespacho);
  }
  // El jefe solo registra técnicos de su unidad y de sus áreas de apoyo
  if (actor.rol === 'Jefe de unidad' && rol === 'Tecnico') {
    return activas.filter((u) => u.id === actor.idUnidad || u.idPadre === actor.idUnidad);
  }
  return [];
}

export function puedeAdministrar(
  actor: Actor,
  objetivo: { rol: string; idUnidad: number },
  unidades: Unidad[],
): boolean {
  if (actor.rol === 'Administrador') {
    return true;
  }
  return (
    objetivo.rol === 'Tecnico' &&
    unidadesPermitidas(actor, 'Tecnico', unidades).some((u) => u.id === objetivo.idUnidad)
  );
}
