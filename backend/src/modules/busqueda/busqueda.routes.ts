// Rutas: define las URL del módulo (todos los usuarios con sesión)
import { Router } from 'express';
import { requiereSesion } from '../../middlewares/auth.middleware';
import { requiereContrasenaVigente } from '../../middlewares/permisos.middleware';
import * as c from './busqueda.controller';

export const busquedaRoutes = Router();
busquedaRoutes.use(requiereSesion, requiereContrasenaVigente);

busquedaRoutes.get('/codigo/:codigo', c.codigoController);
busquedaRoutes.get('/opciones', c.opcionesController);
busquedaRoutes.get('/', c.buscarController);
