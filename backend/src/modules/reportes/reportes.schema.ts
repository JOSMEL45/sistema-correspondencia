// Validación de los filtros de reportes
import { z } from 'zod';

const fecha = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/);

export const periodoSchema = z.object({
  desde: fecha,
  hasta: fecha,
  idUnidad: z.coerce.number().int().min(0).default(0),
});

export const historialSchema = z.object({
  desde: fecha,
  hasta: fecha,
  texto: z.string().trim().max(60).default(''),
  accion: z.string().trim().max(60).default(''),
  pagina: z.coerce.number().int().min(1).max(1000).default(1),
});

export const NOMBRES_CAMPOS = {
  desde: 'Fecha desde',
  hasta: 'Fecha hasta',
  idUnidad: 'Unidad',
};

export type Periodo = z.infer<typeof periodoSchema>;
export type FiltroHistorial = z.infer<typeof historialSchema>;
