// Valida datos con Zod y explica qué campo está mal
import { z } from 'zod';
import { HttpError } from './http-error';

export function validar<T extends z.ZodType>(
  esquema: T,
  datos: unknown,
  nombres: Record<string, string> = {},
): z.output<T> {
  const resultado = esquema.safeParse(datos);
  if (!resultado.success) {
    const campo = resultado.error.issues[0]?.path.join('.') || 'datos';
    if (campo === 'contrasena' || campo === 'nueva') {
      throw new HttpError(400, 'La contraseña debe tener de 8 a 72 caracteres, con letras y números');
    }
    throw new HttpError(400, `Revise el campo: ${nombres[campo] ?? campo}`);
  }
  return resultado.data;
}
