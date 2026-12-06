// Validación de los datos de hojas de ruta
import { z } from 'zod';

const opcional = (maximo: number) => z.string().trim().max(maximo).default('');

export const crearHojaSchema = z.object({
  idTipoTramite: z.coerce.number().int().positive(),
  cite: opcional(120),
  referencia: z.string().trim().min(3).max(500),
  procedencia: opcional(200),
  descripcion: opcional(2000),
  observacion: opcional(1000),
  categoria: z.enum(['urgente', 'prioritario', 'rutinario']).default('rutinario'),
  remitenteContacto: z.string().trim().regex(/^([0-9]{7,8})?$/).default(''),
});

export const NOMBRES_CAMPOS = {
  idTipoTramite: 'Tipo de trámite',
  cite: 'CITE',
  referencia: 'Referencia (mínimo 3 caracteres)',
  procedencia: 'Procedencia',
  descripcion: 'Descripción',
  observacion: 'Observación',
  categoria: 'Categoría',
  remitenteContacto: 'Nro. de contacto (7 u 8 dígitos)',
  motivo: 'Motivo (mínimo 5 caracteres)',
};

// Cada pestaña de Despacho agrupa uno o más estados
export const PESTANAS = {
  nuevas: ['creada'],
  en_proceso: ['en_curso'],
  en_pausa: ['en_pausa'],
  concluidas: ['concluida', 'archivada'],
} as const;

export const listarHojasSchema = z.object({
  pestana: z.enum(['nuevas', 'en_proceso', 'en_pausa', 'concluidas']).default('nuevas'),
  buscar: z.string().trim().max(60).default(''),
  orden: z.enum(['reciente', 'antigua', 'codigo', 'urgente']).default('reciente'),
  pagina: z.coerce.number().int().min(1).max(1000).default(1),
});

export const idHojaSchema = z.object({ id: z.coerce.number().int().positive() });
export const idDocumentoSchema = idHojaSchema.extend({
  idDocumento: z.coerce.number().int().positive(),
});
export const anularSchema = z.object({ motivo: z.string().trim().min(5).max(500) });

export type DatosHoja = z.infer<typeof crearHojaSchema>;
export type FiltroHojas = z.infer<typeof listarHojasSchema>;
