// Rutas: alertas de la persona que inició sesión
import { Request, Response, Router } from 'express';
import { requiereSesion } from '../../middlewares/auth.middleware';
import { requiereContrasenaVigente } from '../../middlewares/permisos.middleware';
import { alertas } from './alertas.service';

export const alertasRoutes = Router();
alertasRoutes.use(requiereSesion, requiereContrasenaVigente);

alertasRoutes.get('/', async (_req: Request, res: Response) => {
  res.json(await alertas(res.locals.usuario));
});
