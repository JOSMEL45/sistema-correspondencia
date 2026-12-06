// Validación de los datos que llegan del formulario
import { z } from 'zod';
import { contrasenaNueva } from '../../shared/contrasena';

export const loginSchema = z.object({
  usuario: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9._-]{3,30}$/),
  contrasena: z.string().min(1).max(72),
});

export type DatosLogin = z.infer<typeof loginSchema>;

export const cambioSchema = z.object({
  actual: z.string().min(1).max(72),
  nueva: contrasenaNueva,
});

export type DatosCambio = z.infer<typeof cambioSchema>;
