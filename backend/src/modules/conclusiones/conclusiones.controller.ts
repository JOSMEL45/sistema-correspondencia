// Controlador: recibe la petición y responde
import { Request, Response } from 'express';
import { ArchivoRecibido } from '../../shared/archivos';
import { validar } from '../../shared/validar';
import {
  NOMBRES_CAMPOS,
  archivarSchema,
  concluirSchema,
  desconcluirDespachoSchema,
  desconcluirSchema,
  enviarArchivoSchema,
  idHojaSchema,
  pestanaSchema,
} from './conclusiones.schema';
import * as servicio from './conclusiones.service';

export async function listarController(req: Request, res: Response) {
  const { pestana } = validar(pestanaSchema, req.params);
  res.json(await servicio.listar(res.locals.usuario, pestana));
}

export async function concluirController(req: Request, res: Response) {
  const { idHoja, motivo } = validar(concluirSchema, req.body, NOMBRES_CAMPOS);
  await servicio.concluir(res.locals.usuario, idHoja, motivo);
  res.status(204).end();
}

export async function archivarController(req: Request, res: Response) {
  const { idHoja, fojas, observacion } = validar(archivarSchema, req.body, NOMBRES_CAMPOS);
  await servicio.archivar(res.locals.usuario.id, idHoja, fojas, observacion);
  res.status(204).end();
}

export async function opcionesController(req: Request, res: Response) {
  const { idHoja } = validar(idHojaSchema, req.query);
  res.json(await servicio.opcionesDesconclusion(idHoja));
}

export async function desconcluirController(req: Request, res: Response) {
  const datos = validar(desconcluirSchema, req.body, NOMBRES_CAMPOS);
  const archivos = (req.files ?? {}) as Record<string, ArchivoRecibido[] | undefined>;
  await servicio.desconcluir(res.locals.usuario.id, datos, archivos['foto']?.[0]);
  res.status(204).end();
}

export async function desconcluirDespachoController(req: Request, res: Response) {
  const { idHoja, motivo } = validar(desconcluirDespachoSchema, req.body, NOMBRES_CAMPOS);
  await servicio.desconcluirEnDespacho(res.locals.usuario.id, idHoja, motivo);
  res.status(204).end();
}

export async function enviarArchivoController(req: Request, res: Response) {
  const { idHoja } = validar(enviarArchivoSchema, req.body, NOMBRES_CAMPOS);
  await servicio.enviarArchivo(res.locals.usuario.id, idHoja);
  res.status(204).end();
}
