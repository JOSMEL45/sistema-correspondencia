export type PestanaConclusion = 'concluidos' | 'por_verificar' | 'por_archivar' | 'archivados';

export const NOMBRES_PESTANAS: Record<PestanaConclusion, string> = {
  concluidos: 'Concluidos por mí',
  por_verificar: 'Por verificar',
  por_archivar: 'Por archivar',
  archivados: 'Archivados',
};

export interface FilaConclusion {
  idHoja: number;
  nroTramite: string;
  tipoTramite: string;
  referencia: string;
  descripcion: string | null;
  estado: string;
  motivo: string;
  fechaConclusion: string;
  concluidoPor: string;
  fechaEnvioArchivo: string | null;
  enviadoPor: string | null;
  fojas: number | null;
  fechaArchivo: string | null;
  observacionArchivo: string | null;
  archivista: string | null;
}

export interface RespuestaConclusiones {
  filas: FilaConclusion[];
  conteos: Record<PestanaConclusion, number>;
}
