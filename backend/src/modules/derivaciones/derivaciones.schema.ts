// Validación de los datos de derivaciones
import { z } from 'zod';

const opcional = (maximo: number) => z.string().trim().max(maximo).default('');
const motivo = z.string().trim().min(5).max(500);

export const derivarSchema = z.object({
  idHoja: z.coerce.number().int().positive(),
  tipo: z.enum(['interna', 'externa']).default('interna'),
  idDestino: z.string().trim().default(''),
  destinoExterno: opcional(200),
  idProveido: z.coerce.number().int().min(0).default(0),
  proveido: z.string().trim().min(3).max(500),
  observacion: opcional(1000),
  fojas: z.coerce.number().int().min(0).max(100000),
  nroCarpeta: opcional(60),
  plazoDias: z.coerce.number().int().min(1).max(365).default(1),
});

export const NOMBRES_CAMPOS = {
  idHoja: 'Hoja de ruta',
  tipo: 'Tipo de derivación',
  idDestino: 'Destinatario',
  destinoExterno: 'Destino externo',
  proveido: 'Proveído (mínimo 3 caracteres)',
  observacion: 'Observación',
  fojas: 'Fojas',
  nroCarpeta: 'Nro. de carpeta',
  plazoDias: 'Plazo en días (1 a 365)',
  motivo: 'Motivo (mínimo 5 caracteres)',
  observacionRetorno: 'Observación del retorno',
  ids: 'Hojas seleccionadas',
  'ids.0': 'Hojas seleccionadas',
};

export const PESTANAS_BANDEJA = ['entrada', 'recepcion', 'enviados'] as const;
export type PestanaBandeja = (typeof PESTANAS_BANDEJA)[number];

export const bandejaSchema = z.object({ pestana: z.enum(PESTANAS_BANDEJA) });
export const idSchema = z.object({ id: z.coerce.number().int().positive() });
export const idHojaQuerySchema = z.object({ idHoja: z.coerce.number().int().positive() });
export const aceptarSchema = z.object({
  ids: z.array(z.coerce.number().int().positive()).min(1).max(100),
});
export const motivoSchema = z.object({ motivo });
export const retornoSchema = z.object({ observacionRetorno: opcional(1000) });

export type DatosDerivacion = z.infer<typeof derivarSchema>;
