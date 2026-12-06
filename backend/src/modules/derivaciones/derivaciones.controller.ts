// Controlador: recibe la petición y responde
import { Request, Response } from 'express';
import { ArchivoRecibido } from '../../shared/archivos';
import { validar } from '../../shared/validar';
import {
  NOMBRES_CAMPOS,
  aceptarSchema,
  bandejaSchema,
  derivarSchema,
  idHojaQuerySchema,
  idSchema,
  motivoSchema,
  retornoSchema,
} from './derivaciones.schema';
import * as servicio from './derivaciones.service';

type ArchivosPorCampo = Record<string, ArchivoRecibido[] | undefined>;

export async function opcionesController(req: Request, res: Response) {
  const { idHoja } = validar(idHojaQuerySchema, req.query);
  res.json(await servicio.opciones(res.locals.usuario, idHoja));
}

export async function bandejaController(req: Request, res: Response) {
  const { pestana } = validar(bandejaSchema, req.params);
  res.json(await servicio.bandeja(res.locals.usuario.id, pestana));
}

export async function derivarController(req: Request, res: Response) {
  const datos = validar(derivarSchema, req.body, NOMBRES_CAMPOS);
  const archivos = (req.files ?? {}) as ArchivosPorCampo;
  const foto = archivos['foto']?.[0];
  const pdfs = archivos['documentos'] ?? [];
  res.status(201).json(await servicio.derivar(res.locals.usuario, datos, foto, pdfs));
}

export async function aceptarController(req: Request, res: Response) {
  const { ids } = validar(aceptarSchema, req.body, NOMBRES_CAMPOS);
  res.json(await servicio.aceptar(res.locals.usuario.id, ids));
}

export async function rechazarController(req: Request, res: Response) {
  const { id } = validar(idSchema, req.params);
  const { motivo } = validar(motivoSchema, req.body, NOMBRES_CAMPOS);
  await servicio.rechazar(res.locals.usuario.id, id, motivo);
  res.status(204).end();
}

export async function retractarController(req: Request, res: Response) {
  const { id } = validar(idSchema, req.params);
  const { motivo } = validar(motivoSchema, req.body, NOMBRES_CAMPOS);
  await servicio.retractar(res.locals.usuario.id, id, motivo);
  res.status(204).end();
}

export async function retornoController(req: Request, res: Response) {
  const { id } = validar(idSchema, req.params);
  const { observacionRetorno } = validar(retornoSchema, req.body, NOMBRES_CAMPOS);
  await servicio.registrarRetorno(res.locals.usuario.id, id, observacionRetorno);
  res.status(204).end();
}
