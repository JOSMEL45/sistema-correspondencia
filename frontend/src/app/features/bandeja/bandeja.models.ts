export type PestanaBandeja = 'entrada' | 'recepcion' | 'enviados';

export const PESTANAS_BANDEJA: { clave: PestanaBandeja; nombre: string; icono: string; vacio: string }[] = [
  { clave: 'entrada', nombre: 'Por aceptar', icono: 'lucideInbox', vacio: 'No tiene hojas por aceptar.' },
  { clave: 'recepcion', nombre: 'En mi poder', icono: 'lucideFolderOpen', vacio: 'No tiene hojas en su poder.' },
  { clave: 'enviados', nombre: 'Enviadas sin aceptar', icono: 'lucideSend', vacio: 'Todas sus hojas enviadas ya fueron aceptadas.' },
];

export interface PersonaResumen {
  nombre: string;
  cargo: string;
  unidad: string;
  celular: string | null;
}

export interface FilaBandeja {
  id: number;
  idHoja: number;
  nroTramite: string;
  tipoTramite: string;
  referencia: string;
  categoria: string;
  nroPaso: number;
  proveido: string;
  observacion: string | null;
  fojas: number | null;
  nroCarpeta: string | null;
  plazoDias: number;
  fechaEnvio: string;
  fechaRecepcion: string | null;
  limite: string | null;
  segundosRestantes: number;
  segundosAtraso: number;
  tipo: 'derivada' | 'devuelta';
  motivo: string | null;
  remitente: PersonaResumen;
  destinatario: PersonaResumen | null;
}

export interface RespuestaBandeja {
  filas: FilaBandeja[];
  conteos: Record<PestanaBandeja, number>;
}

export interface Destinatario {
  id: string;
  nombre: string;
  cargo: string;
  unidad: string;
  grupo: string;
}

export interface OpcionesDerivacion {
  hoja: { id: number; nroTramite: string; referencia: string; estado: string; tipoTramite: string };
  destinatarios: Destinatario[];
  proveidos: { id: number; texto: string }[];
  puedeExterna: boolean;
}

export const ESTADOS_PASO: Record<string, string> = {
  derivada: 'Enviada, sin aceptar',
  recibida: 'Recibida',
  atendida: 'Atendida',
  rechazada: 'Rechazada',
  retractada: 'Retractada',
  concluida: 'Concluida',
  externa: 'En instancia externa',
  retornada: 'Retornó',
};
