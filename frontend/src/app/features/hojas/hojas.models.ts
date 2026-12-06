export type Pestana = 'nuevas' | 'en_proceso' | 'en_pausa' | 'concluidas';

export type OrdenHojas = 'reciente' | 'antigua' | 'codigo' | 'urgente';

export const PESTANAS: { clave: Pestana; nombre: string; icono: string; vacio: string }[] = [
  { clave: 'nuevas', nombre: 'Nuevas', icono: 'lucideFilePlus', vacio: 'No hay hojas nuevas sin derivar.' },
  { clave: 'en_proceso', nombre: 'En proceso', icono: 'lucideLoader', vacio: 'No hay hojas en proceso.' },
  { clave: 'en_pausa', nombre: 'En pausa', icono: 'lucideCirclePause', vacio: 'No hay hojas en instancias externas.' },
  { clave: 'concluidas', nombre: 'Concluidas', icono: 'lucideCircleCheck', vacio: 'No hay hojas concluidas.' },
];

export const ESTADOS: Record<string, string> = {
  creada: 'Nueva',
  en_curso: 'En proceso',
  en_pausa: 'En pausa',
  concluida: 'Concluida',
  archivada: 'Archivada',
  anulada: 'Anulada',
};

export const CATEGORIAS: Record<string, string> = {
  urgente: 'Urgente',
  prioritario: 'Prioritario',
  rutinario: 'Rutinario',
};

export interface FilaHoja {
  id: number;
  nroTramite: string;
  tipoTramite: string;
  estado: string;
  categoria: string;
  cite: string | null;
  referencia: string;
  descripcion: string | null;
  fechaIngreso: string;
  archivos: number;
  idDerivacionActiva: number | null;
  estadoPaso: string | null;
  ubicacion: string | null;
  // Paso activo: quién tiene la hoja y quién se la envió
  paso: {
    estado: string;
    fechaEnvio: string;
    externa: string | null;
    destino: PersonaHoja | null;
    origen: PersonaHoja | null;
  } | null;
  creador: PersonaHoja | null;
}

export interface PersonaHoja {
  nombre: string;
  cargo: string;
  unidad: string;
  celular: string | null;
}

export interface PaginaHojas {
  total: number;
  pagina: number;
  porPagina: number;
  hojas: FilaHoja[];
  conteos: Record<Pestana, number>;
}

export interface Documento {
  id: number;
  clase: string;
  nombre: string;
  tamano: number;
  subidoEn: string;
  subidoPor: string;
}

export interface DetalleHoja {
  id: number;
  nroTramite: string;
  tipoTramite: string;
  estado: string;
  categoria: string;
  fechaIngreso: string;
  cite: string | null;
  referencia: string;
  procedencia: string | null;
  descripcion: string | null;
  observacion: string | null;
  remitenteNombre: string;
  remitenteCargo: string | null;
  remitenteDependencia: string | null;
  remitenteContacto: string | null;
  motivoAnulacion: string | null;
  creadoPor: string;
  oficina: string;
  documentos: Documento[];
  ruta: Paso[];
  conclusiones: Conclusion[];
}

export interface Conclusion {
  id: number;
  motivo: string;
  fecha: string;
  concluidoPor: string;
  desconcluidaEn: string | null;
  motivoDesconclusion: string | null;
  desconcluidaPor: string | null;
  fechaEnvioArchivo: string | null;
  enviadoPor: string | null;
  fojas: number | null;
  fechaArchivo: string | null;
  observacionArchivo: string | null;
  fechaSalida: string | null;
  archivista: string | null;
}

export interface Paso {
  id: number;
  nroPaso: number;
  tipo: string;
  estado: string;
  fechaEnvio: string;
  fechaRespuesta: string | null;
  fechaCierre: string | null;
  limiteAceptacion: string | null;
  limiteAtencion: string | null;
  proveido: string;
  observacion: string | null;
  fojas: number | null;
  nroCarpeta: string | null;
  plazoDias: number | null;
  destinoExterno: string | null;
  motivoRechazo: string | null;
  motivoRetiro: string | null;
  observacionRetorno: string | null;
  atrasoAceptacion: number;
  atrasoAtencion: number;
  remitente: { nombre: string; cargo: string; unidad: string } | null;
  destinatario: { nombre: string; cargo: string; unidad: string } | null;
}

export interface OpcionesHoja {
  tipos: { id: number; nombre: string }[];
  remitente: { nombre: string; cargo: string; dependencia: string; contacto: string | null };
}

export function tamanoLegible(bytes: number): string {
  return bytes >= 1024 * 1024
    ? `${(bytes / 1024 / 1024).toFixed(1)} MB`
    : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}
