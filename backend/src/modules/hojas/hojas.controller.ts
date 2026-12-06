// Controlador: recibe la petición y responde
import { Request, Response } from 'express';
import { validar } from '../../shared/validar';
import {
  NOMBRES_CAMPOS,
  anularSchema,
  crearHojaSchema,
  idDocumentoSchema,
  idHojaSchema,
  listarHojasSchema,
} from './hojas.schema';
import * as servicio from './hojas.service';

export async function opcionesController(_req: Request, res: Response) {
  res.json(await servicio.opciones(res.locals.usuario.id));
}

export async function listarController(req: Request, res: Response) {
  res.json(await servicio.listar(validar(listarHojasSchema, req.query)));
}

export async function obtenerController(req: Request, res: Response) {
  const { id } = validar(idHojaSchema, req.params);
  res.json(await servicio.obtener(res.locals.usuario, id));
}

export async function crearController(req: Request, res: Response) {
  const datos = validar(crearHojaSchema, req.body, NOMBRES_CAMPOS);
  const archivos = (req.files ?? []) as servicio.ArchivoRecibido[];
  res.status(201).json(await servicio.crear(res.locals.usuario.id, datos, archivos));
}

export async function anularController(req: Request, res: Response) {
  const { id } = validar(idHojaSchema, req.params);
  const { motivo } = validar(anularSchema, req.body, NOMBRES_CAMPOS);
  await servicio.anular(res.locals.usuario.id, id, motivo);
  res.status(204).end();
}

export async function documentoController(req: Request, res: Response) {
  const { id, idDocumento } = validar(idDocumentoSchema, req.params);
  res.json(await servicio.verDocumento(res.locals.usuario, id, idDocumento));
}

export async function fotosController(req: Request, res: Response) {
  const { id } = validar(idHojaSchema, req.params);
  res.json(await servicio.verFotos(res.locals.usuario, id));
}
