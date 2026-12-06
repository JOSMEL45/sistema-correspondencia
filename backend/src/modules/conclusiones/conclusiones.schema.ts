// Validación de los datos de conclusión, archivo y desconclusión
import { z } from 'zod';
import { derivarSchema } from '../derivaciones/derivaciones.schema';

const motivo = z.string().trim().min(5).max(500);

export const PESTANAS_CONCLUSION = ['concluidos', 'por_verificar', 'por_archivar', 'archivados'] as const;
export type PestanaConclusion = (typeof PESTANAS_CONCLUSION)[number];

export const pestanaSchema = z.object({ pestana: z.enum(PESTANAS_CONCLUSION) });
export const idHojaSchema = z.object({ idHoja: z.coerce.number().int().positive() });
export const enviarArchivoSchema = idHojaSchema;

export const concluirSchema = z.object({
  idHoja: z.coerce.number().int().positive(),
  motivo,
});

export const archivarSchema = z.object({
  idHoja: z.coerce.number().int().positive(),
  fojas: z.coerce.number().int().min(1).max(100000),
  observacion: z.string().trim().max(1000).default(''),
});

// Desconcluir: motivo y los datos de la derivación hacia Despacho
export const desconcluirSchema = derivarSchema
  .omit({ tipo: true, destinoExterno: true })
  .extend({ motivo });

// Despacho desconcluye sin derivar: la hoja vuelve a su poder
export const desconcluirDespachoSchema = concluirSchema;

export const NOMBRES_CAMPOS = {
  idHoja: 'Hoja de ruta',
  motivo: 'Motivo (mínimo 5 caracteres)',
  fojas: 'Fojas (mínimo 1)',
  observacion: 'Observación',
  idDestino: 'Destinatario de Despacho',
  proveido: 'Proveído (mínimo 3 caracteres)',
  nroCarpeta: 'Nro. de carpeta',
  plazoDias: 'Plazo en días (1 a 365)',
};

export type DatosDesconclusion = z.infer<typeof desconcluirSchema>;
