// Rutas: define las URL del módulo
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { requiereSesion } from '../../middlewares/auth.middleware';
import {
  cambiarContrasenaController,
  loginController,
  logoutController,
  sesionController,
} from './auth.controller';

// Frena los intentos repetidos de adivinar contraseñas
const limiteLogin = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  message: { message: 'Demasiados intentos. Espere 15 minutos.' },
});

const limiteCambio = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  message: { message: 'Demasiados intentos. Espere 15 minutos.' },
});

export const authRoutes = Router();
authRoutes.post('/login', limiteLogin, loginController);
authRoutes.get('/sesion', requiereSesion, sesionController);
authRoutes.post('/logout', requiereSesion, logoutController);
authRoutes.post('/cambiar-contrasena', limiteCambio, requiereSesion, cambiarContrasenaController);
