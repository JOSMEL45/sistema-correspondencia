// Controlador: recibe la petición y responde
import { Request, Response } from 'express';
import { getDatabaseStatus, getStatus } from './health.service';

export function healthController(_req: Request, res: Response) {
  res.json(getStatus());
}

export async function databaseHealthController(_req: Request, res: Response) {
  res.json(await getDatabaseStatus());
}
