// Exige una sesión válida antes de entrar a una ruta
import { NextFunction, Request, Response } from 'express';
import { obtenerSesion } from '../modules/auth/auth.service';
import { HttpError } from '../shared/http-error';

export async function requiereSesion(req: Request, res: Response, next: NextFunction) {
  const [tipo, token] = (req.headers.authorization ?? '').split(' ');
  if (tipo !== 'Bearer' || !token) {
    throw new HttpError(401, 'Debe iniciar sesión');
  }
  res.locals.usuario = await obtenerSesion(token);
  res.locals.token = token;
  next();
}
