// Arma la aplicación: seguridad, rutas y manejo de errores
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env';
import { authRoutes } from './modules/auth/auth.routes';
import { alertasRoutes } from './modules/alertas/alertas.routes';
import { estadisticasRoutes } from './modules/estadisticas/estadisticas.routes';
import { reportesRoutes } from './modules/reportes/reportes.routes';
import { busquedaRoutes } from './modules/busqueda/busqueda.routes';
import { conclusionesRoutes } from './modules/conclusiones/conclusiones.routes';
import { derivacionesRoutes } from './modules/derivaciones/derivaciones.routes';
import { healthRoutes } from './modules/health/health.routes';
import { hojasRoutes } from './modules/hojas/hojas.routes';
import { usuariosRoutes } from './modules/usuarios/usuarios.routes';
import { errorMiddleware } from './middlewares/error.middleware';

export const app = express();

app.use(helmet());
app.use(cors({ origin: env.frontendUrl }));
app.use(express.json());

app.use('/api/health', healthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/usuarios', usuariosRoutes);
app.use('/api/hojas', hojasRoutes);
app.use('/api/derivaciones', derivacionesRoutes);
app.use('/api/conclusiones', conclusionesRoutes);
app.use('/api/busqueda', busquedaRoutes);
app.use('/api/alertas', alertasRoutes);
app.use('/api/reportes', reportesRoutes);
app.use('/api/estadisticas', estadisticasRoutes);

app.use(errorMiddleware);
