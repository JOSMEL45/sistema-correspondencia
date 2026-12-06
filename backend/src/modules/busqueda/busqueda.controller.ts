// Controlador: recibe la petición y responde
import { Request, Response } from 'express';
import { validar } from '../../shared/validar';
import { NOMBRES_CAMPOS, codigoSchema, filtrosSchema } from './busqueda.schema';
import * as servicio from './busqueda.service';

export async function codigoController(req: Request, res: Response) {
  const { codigo } = validar(codigoSchema, req.params, NOMBRES_CAMPOS);
  res.json(await servicio.porCodigo(res.locals.usuario, codigo));
}

export async function opcionesController(_req: Request, res: Response) {
  res.json(await servicio.opciones());
}

export async function buscarController(req: Request, res: Response) {
  const filtros = validar(filtrosSchema, req.query, NOMBRES_CAMPOS);
  res.json(await servicio.buscar(res.locals.usuario, filtros));
}
