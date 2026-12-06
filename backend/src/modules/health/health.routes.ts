// Rutas: define las URL del módulo
import { Router } from 'express';
import { databaseHealthController, healthController } from './health.controller';

export const healthRoutes = Router();
healthRoutes.get('/', healthController);
healthRoutes.get('/db', databaseHealthController);
