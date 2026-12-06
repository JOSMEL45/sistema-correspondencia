import { PersonaResumen } from '../bandeja/bandeja.models';

export interface Ubicacion {
  situacion: string;
  lugar: string;
  persona: PersonaResumen | null;
  desde: string | null;
  limite: string | null;
  plazoDias: number | null;
  segundosRestantes: number | null;
  segundosAtraso: number | null;
  segundosEnPausa: number | null;
}

export interface PasoResumen {
  nroPaso: number;
  tipo: string;
  estado: string;
  fechaEnvio: string;
  fechaRespuesta: string | null;
  de: string;
  para: string;
}

export interface ResultadoCodigo {
  hoja: {
    id: number;
    nroTramite: string;
    tipoTramite: string;
    referencia: string;
    estado: string;
    categoria: string;
    fechaIngreso: string;
  };
  ubicacion: Ubicacion;
  ruta: PasoResumen[];
  puedeVerDetalle: boolean;
}

export interface FiltrosBusqueda {
  texto: string;
  estado: string;
  idTipo: number;
  categoria: string;
  desde: string;
  hasta: string;
}

export interface FilaBusqueda {
  id: number;
  nroTramite: string;
  tipoTramite: string;
  estado: string;
  categoria: string;
  cite: string | null;
  referencia: string;
  fechaIngreso: string;
  ubicacion: string | null;
}

export interface ResultadoBusqueda {
  total: number;
  pagina: number;
  porPagina: number;
  todas: boolean;
  hojas: FilaBusqueda[];
}
