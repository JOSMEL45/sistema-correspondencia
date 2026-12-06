// Revisa qué puede hacer la persona que ya inició sesión
import { NextFunction, Request, Response } from 'express';
import { HttpError } from '../shared/http-error';

export function requiereContrasenaVigente(_req: Request, res: Response, next: NextFunction) {
  if (res.locals.usuario.debeCambiarContrasena) {
    throw new HttpError(403, 'Debe cambiar su contraseña antes de continuar');
  }
  next();
}

export function requiereRol(...roles: string[]) {
  return (_req: Request, res: Response, next: NextFunction) => {
    if (!roles.includes(res.locals.usuario.rol)) {
      throw new HttpError(403, 'No tiene permiso para esta acción');
    }
    next();
  };
}

// Archivista: técnico del área de Archivo
export function requiereArchivista(_req: Request, res: Response, next: NextFunction) {
  const { rol, esArchivo } = res.locals.usuario;
  if (rol !== 'Tecnico' || !esArchivo) {
    throw new HttpError(403, 'Solo el Archivista puede realizar esta acción');
  }
  next();
}
