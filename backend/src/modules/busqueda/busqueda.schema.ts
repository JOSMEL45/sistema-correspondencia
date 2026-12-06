// Validación de las búsquedas
import { z } from 'zod';

export const codigoSchema = z.object({
  codigo: z.string().trim().regex(/^[0-9]{6,12}$/),
});

const fecha = z
  .string()
  .trim()
  .regex(/^(\d{4}-\d{2}-\d{2})?$/)
  .default('');

export const filtrosSchema = z.object({
  texto: z.string().trim().max(60).default(''),
  estado: z
    .enum(['', 'creada', 'en_curso', 'en_pausa', 'concluida', 'archivada', 'anulada'])
    .default(''),
  idTipo: z.coerce.number().int().min(0).default(0),
  categoria: z.enum(['', 'urgente', 'prioritario', 'rutinario']).default(''),
  desde: fecha,
  hasta: fecha,
  pagina: z.coerce.number().int().min(1).max(1000).default(1),
});

export const NOMBRES_CAMPOS = {
  codigo: 'Código (solo números, como 01051226)',
  desde: 'Fecha desde',
  hasta: 'Fecha hasta',
};

export type Filtros = z.infer<typeof filtrosSchema>;
