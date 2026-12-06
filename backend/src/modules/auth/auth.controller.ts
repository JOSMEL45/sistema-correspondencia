// Controlador: recibe la petición y responde
import { Request, Response } from 'express';
import { HttpError } from '../../shared/http-error';
import { validar } from '../../shared/validar';
import { cambioSchema, loginSchema } from './auth.schema';
import { cambiarContrasena, cerrarSesion, iniciarSesion } from './auth.service';

export async function loginController(req: Request, res: Response) {
  const datos = loginSchema.safeParse(req.body);
  if (!datos.success) {
    throw new HttpError(400, 'Escriba un usuario y una contraseña válidos');
  }
  res.json(await iniciarSesion(datos.data));
}

export function sesionController(_req: Request, res: Response) {
  res.json(res.locals.usuario);
}

export async function logoutController(_req: Request, res: Response) {
  await cerrarSesion(res.locals.usuario.id, res.locals.token);
  res.status(204).end();
}

export async function cambiarContrasenaController(req: Request, res: Response) {
  const datos = validar(cambioSchema, req.body);
  const { id, nombreUsuario } = res.locals.usuario;
  res.json(await cambiarContrasena(id, nombreUsuario, datos));
}
