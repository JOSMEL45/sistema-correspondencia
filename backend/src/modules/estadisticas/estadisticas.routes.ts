// Rutas: estadísticas para la pantalla de inicio (todas las personas con sesión)
import { Request, Response, Router } from 'express';
import { z } from 'zod';
import { requiereSesion } from '../../middlewares/auth.middleware';
import { requiereContrasenaVigente } from '../../middlewares/permisos.middleware';
import { validar } from '../../shared/validar';
import { inicio } from './estadisticas.service';

export const estadisticasRoutes = Router();
estadisticasRoutes.use(requiereSesion, requiereContrasenaVigente);

const filtro = z.object({
  anio: z.coerce.number().int().min(2000).max(2100).default(() => new Date().getFullYear()),
});

estadisticasRoutes.get('/inicio', async (req: Request, res: Response) => {
  const { anio } = validar(filtro, req.query, { anio: 'Año' });
  res.json(await inicio(res.locals.usuario, anio));
});
