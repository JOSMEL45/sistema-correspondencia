// Rutas: define las URL del módulo
import { Router } from 'express';
import { recibirDerivacion } from '../../middlewares/archivos.middleware';
import { requiereSesion } from '../../middlewares/auth.middleware';
import { requiereContrasenaVigente, requiereRol } from '../../middlewares/permisos.middleware';
import * as c from './derivaciones.controller';

export const derivacionesRoutes = Router();
derivacionesRoutes.use(requiereSesion, requiereContrasenaVigente);
// El Administrador no deriva ni recibe hojas de ruta
derivacionesRoutes.use(requiereRol('Despacho', 'Jefe de unidad', 'Tecnico'));

derivacionesRoutes.get('/opciones', c.opcionesController);
derivacionesRoutes.get('/bandeja/:pestana', c.bandejaController);
derivacionesRoutes.post('/', recibirDerivacion, c.derivarController);
derivacionesRoutes.post('/aceptar', c.aceptarController);
derivacionesRoutes.post('/:id/rechazar', c.rechazarController);
derivacionesRoutes.post('/:id/retractar', c.retractarController);
derivacionesRoutes.post('/:id/retorno', requiereRol('Despacho'), c.retornoController);
