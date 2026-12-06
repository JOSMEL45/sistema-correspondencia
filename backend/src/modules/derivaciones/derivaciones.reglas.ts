// Reglas: a quién puede derivar cada rol
export interface Persona {
  id: string;
  nombre: string;
  cargo: string;
  rol: string;
  idUnidad: number;
  idUnidadPadre: number | null;
  unidad: string;
  unidadPrincipal: string;
  esDespacho: boolean;
  participa: boolean;
}

export interface Destinatario {
  id: string;
  nombre: string;
  cargo: string;
  unidad: string;
  grupo: string;
}

// Las áreas de apoyo pertenecen a una unidad principal
export function principal(p: Persona): number {
  return p.idUnidadPadre ?? p.idUnidad;
}

const esPersonalDeUnidad = (p: Persona) => p.rol === 'Jefe de unidad' || p.rol === 'Tecnico';

export function destinatarios(actor: Persona, todos: Persona[]): Destinatario[] {
  const otros = todos.filter((p) => p.id !== actor.id);
  let elegidos: { persona: Persona; grupo: string }[] = [];

  if (actor.rol === 'Despacho') {
    // Despacho deriva al jefe o a un técnico de las 4 unidades
    elegidos = otros
      .filter((p) => esPersonalDeUnidad(p) && p.participa && !p.esDespacho)
      .map((p) => ({ persona: p, grupo: p.unidadPrincipal }));
  } else if (actor.rol === 'Jefe de unidad') {
    elegidos = otros.flatMap((p) => {
      if (p.rol === 'Tecnico' && principal(p) === principal(actor)) {
        return [{ persona: p, grupo: 'Mis técnicos' }];
      }
      if (p.rol === 'Jefe de unidad') {
        return [{ persona: p, grupo: 'Otras unidades' }];
      }
      if (p.rol === 'Despacho') {
        return [{ persona: p, grupo: 'Despacho' }];
      }
      return [];
    });
  } else if (actor.rol === 'Tecnico') {
    // El técnico deriva solo dentro de su unidad
    elegidos = otros
      .filter((p) => esPersonalDeUnidad(p) && principal(p) === principal(actor))
      .map((p) => ({ persona: p, grupo: 'Mi unidad' }));
  }

  return elegidos.map(({ persona, grupo }) => ({
    id: persona.id,
    nombre: persona.nombre,
    cargo: persona.cargo,
    unidad: persona.unidad,
    grupo,
  }));
}
