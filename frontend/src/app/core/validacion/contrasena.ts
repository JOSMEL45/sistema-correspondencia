export const REGLA_CONTRASENA = 'La contraseña debe tener de 8 a 72 caracteres, con letras y números.';

export function contrasenaValida(valor: string): boolean {
  return valor.length >= 8 && valor.length <= 72 && /[A-Za-z]/.test(valor) && /[0-9]/.test(valor);
}
