import { HttpErrorResponse } from '@angular/common/http';

// Convierte un error del servidor en un texto que la persona entienda
export function mensajeDeError(error: HttpErrorResponse): string {
  if (error.status === 0) {
    return 'No se pudo conectar con el servidor. Revise que el backend esté encendido.';
  }
  const cuerpo = error.error as { message?: string } | null;
  return cuerpo?.message ?? 'Ocurrió un error inesperado.';
}
