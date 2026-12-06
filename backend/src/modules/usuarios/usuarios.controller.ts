// Controlador: recibe la petición y responde
import { Request, Response } from 'express';
import { validar } from '../../shared/validar';
import {
  crearUsuarioSchema,
  datosPersonaSchema,
  estadoSchema,
  idSchema,
  listarSchema,
  restablecerSchema,
} from './usuarios.schema';
import * as servicio from './usuarios.service';

export async function opcionesController(_req: Request, res: Response) {
  res.json(await servicio.opciones(res.locals.usuario));
}

export async function listarController(req: Request, res: Response) {
  res.json(await servicio.listar(res.locals.usuario, validar(listarSchema, req.query)));
}

export async function obtenerController(req: Request, res: Response) {
  const { id } = validar(idSchema, req.params);
  res.json(await servicio.obtener(res.locals.usuario, id));
}

export async function crearController(req: Request, res: Response) {
  const datos = validar(crearUsuarioSchema, req.body);
  res.status(201).json(await servicio.crear(res.locals.usuario, datos));
}

export async function modificarController(req: Request, res: Response) {
  const { id } = validar(idSchema, req.params);
  const datos = validar(datosPersonaSchema, req.body);
  res.json(await servicio.modificar(res.locals.usuario, id, datos));
}

export async function estadoController(req: Request, res: Response) {
  const { id } = validar(idSchema, req.params);
  const { activo } = validar(estadoSchema, req.body);
  res.json(await servicio.cambiarEstado(res.locals.usuario, id, activo));
}

export async function restablecerController(req: Request, res: Response) {
  const { id } = validar(idSchema, req.params);
  const { contrasena } = validar(restablecerSchema, req.body);
  await servicio.restablecerContrasena(res.locals.usuario, id, contrasena);
  res.status(204).end();
}
