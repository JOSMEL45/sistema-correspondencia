export interface DatosPersona {
  nombres: string;
  apellidos: string;
  cargo: string;
  idUnidad: number;
  ci: string;
  ciExpedido: string;
  celular: string;
  correo: string;
  sexo: string;
}

export interface DatosUsuarioNuevo extends DatosPersona {
  rol: string;
  usuario: string;
  contrasena: string;
}

export interface FichaUsuario {
  id: string;
  nombreUsuario: string;
  nombres: string;
  apellidos: string;
  ci: string;
  ciExpedido: string;
  celular: string | null;
  correo: string | null;
  sexo: string | null;
  rol: string;
  cargo: string;
  idUnidad: number;
  unidad: string;
  activo: boolean;
  fechaHabilitacion: string;
}

export interface PaginaUsuarios {
  total: number;
  pagina: number;
  porPagina: number;
  usuarios: FichaUsuario[];
}

export interface UnidadOpcion {
  id: number;
  nombre: string;
  cargos: string[];
}

export interface RolOpcion {
  nombre: string;
  unidades: UnidadOpcion[];
}

export function nombreRol(rol: string): string {
  return rol === 'Tecnico' ? 'Técnico' : rol;
}
