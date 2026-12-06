// Rutas: define las URL del módulo
import { Router } from 'express';
import { requiereSesion } from '../../middlewares/auth.middleware';
import { requiereContrasenaVigente, requiereRol } from '../../middlewares/permisos.middleware';
import * as c from './usuarios.controller';

export const usuariosRoutes = Router();
usuariosRoutes.use(requiereSesion, requiereContrasenaVigente);
usuariosRoutes.use(requiereRol('Administrador', 'Jefe de unidad'));

usuariosRoutes.get('/opciones', c.opcionesController);
usuariosRoutes.get('/', c.listarController);
usuariosRoutes.get('/:id', c.obtenerController);
usuariosRoutes.post('/', c.crearController);
usuariosRoutes.put('/:id', c.modificarController);
usuariosRoutes.patch('/:id/estado', c.estadoController);
usuariosRoutes.post('/:id/contrasena', c.restablecerController);
