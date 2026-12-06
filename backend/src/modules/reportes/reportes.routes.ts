// Rutas: reportes (Administrador, Despacho y jefes) e historial (solo Administrador)
import { Request, Response, Router } from 'express';
import { requiereSesion } from '../../middlewares/auth.middleware';
import { requiereContrasenaVigente, requiereRol } from '../../middlewares/permisos.middleware';
import { validar } from '../../shared/validar';
import { NOMBRES_CAMPOS, historialSchema, periodoSchema } from './reportes.schema';
import * as servicio from './reportes.service';

export const reportesRoutes = Router();
reportesRoutes.use(requiereSesion, requiereContrasenaVigente);
reportesRoutes.use(requiereRol('Administrador', 'Despacho', 'Jefe de unidad'));

reportesRoutes.get('/opciones', async (_req: Request, res: Response) => {
  res.json(await servicio.opciones(res.locals.usuario));
});

reportesRoutes.get('/resumen', async (req: Request, res: Response) => {
  res.json(await servicio.resumen(res.locals.usuario, validar(periodoSchema, req.query, NOMBRES_CAMPOS)));
});

reportesRoutes.get('/incumplimientos', async (req: Request, res: Response) => {
  res.json(
    await servicio.incumplimientos(res.locals.usuario, validar(periodoSchema, req.query, NOMBRES_CAMPOS)),
  );
});

reportesRoutes.get('/historial', requiereRol('Administrador'), async (req: Request, res: Response) => {
  res.json(await servicio.historial(validar(historialSchema, req.query, NOMBRES_CAMPOS)));
});
