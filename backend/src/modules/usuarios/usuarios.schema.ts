// Validación de los datos que llegan de los formularios
import { z } from 'zod';
import { contrasenaNueva } from '../../shared/contrasena';
import { ROLES } from './usuarios.reglas';

const texto = (minimo: number, maximo: number) => z.string().trim().min(minimo).max(maximo);

export const datosPersonaSchema = z.object({
  nombres: texto(2, 80),
  apellidos: texto(2, 80),
  cargo: texto(2, 120),
  idUnidad: z.number().int().positive(),
  ci: z.string().trim().toUpperCase().regex(/^[0-9]{4,10}(-[0-9A-Z]{1,3})?$/),
  ciExpedido: z.enum(['LP', 'OR', 'PT', 'CB', 'CH', 'TJ', 'SC', 'BE', 'PD']),
  celular: z.string().trim().regex(/^([0-9]{7,8})?$/),
  correo: z.string().trim().max(120).regex(/^$|^[^@\s]+@[^@\s]+\.[^@\s]+$/),
  sexo: z.enum(['M', 'F']),
});

export const crearUsuarioSchema = datosPersonaSchema.extend({
  rol: z.enum(ROLES),
  usuario: z.string().trim().toLowerCase().regex(/^[a-z0-9._-]{3,30}$/),
  contrasena: contrasenaNueva,
});

export const estadoSchema = z.object({ activo: z.boolean() });
export const restablecerSchema = z.object({ contrasena: contrasenaNueva });
export const idSchema = z.object({ id: z.string().uuid() });

export const listarSchema = z.object({
  buscar: z.string().trim().max(60).default(''),
  pagina: z.coerce.number().int().min(1).max(1000).default(1),
});

export type DatosPersona = z.infer<typeof datosPersonaSchema>;
export type DatosUsuarioNuevo = z.infer<typeof crearUsuarioSchema>;
export type Filtro = z.infer<typeof listarSchema>;
