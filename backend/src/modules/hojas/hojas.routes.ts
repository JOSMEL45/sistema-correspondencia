// Rutas: define las URL del módulo
import { Router } from 'express';
import { recibirPdf } from '../../middlewares/archivos.middleware';
import { requiereSesion } from '../../middlewares/auth.middleware';
import { requiereContrasenaVigente, requiereRol } from '../../middlewares/permisos.middleware';
import * as c from './hojas.controller';

const despacho = requiereRol('Despacho');
const despachoOAdministrador = requiereRol('Despacho', 'Administrador');

export const hojasRoutes = Router();
hojasRoutes.use(requiereSesion, requiereContrasenaVigente);

hojasRoutes.get('/opciones', despacho, c.opcionesController);
hojasRoutes.get('/', despachoOAdministrador, c.listarController);
// El detalle también lo ven quienes participaron en la hoja (se revisa en el servicio)
hojasRoutes.get('/:id', c.obtenerController);
hojasRoutes.get('/:id/documentos/:idDocumento', c.documentoController);
hojasRoutes.get('/:id/fotos', c.fotosController);
hojasRoutes.post('/', despacho, recibirPdf, c.crearController);
hojasRoutes.patch('/:id/anular', despacho, c.anularController);
