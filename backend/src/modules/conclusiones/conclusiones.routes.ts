// Rutas: define las URL del módulo
import { Router } from 'express';
import { recibirDerivacion } from '../../middlewares/archivos.middleware';
import { requiereSesion } from '../../middlewares/auth.middleware';
import {
  requiereArchivista,
  requiereContrasenaVigente,
  requiereRol,
} from '../../middlewares/permisos.middleware';
import * as c from './conclusiones.controller';

export const conclusionesRoutes = Router();
conclusionesRoutes.use(requiereSesion, requiereContrasenaVigente);

conclusionesRoutes.get(
  '/lista/:pestana',
  requiereRol('Despacho', 'Jefe de unidad', 'Tecnico'),
  c.listarController,
);
// Concluyen el jefe de unidad y Despacho
conclusionesRoutes.post('/concluir', requiereRol('Jefe de unidad', 'Despacho'), c.concluirController);
// Despacho verifica y envía al Archivista
conclusionesRoutes.post('/enviar-archivo', requiereRol('Despacho'), c.enviarArchivoController);
conclusionesRoutes.post('/archivar', requiereArchivista, c.archivarController);
conclusionesRoutes.get('/desconcluir/opciones', requiereArchivista, c.opcionesController);
conclusionesRoutes.post('/desconcluir', requiereArchivista, recibirDerivacion, c.desconcluirController);
conclusionesRoutes.post('/desconcluir-despacho', requiereRol('Despacho'), c.desconcluirDespachoController);
