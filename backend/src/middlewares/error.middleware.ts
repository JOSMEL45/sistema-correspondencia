// Atrapa los errores de toda la aplicación
import { NextFunction, Request, Response } from 'express';
import { HttpError } from '../shared/http-error';

export function errorMiddleware(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
) {
  if (err instanceof HttpError) {
    res.status(err.status).json({ message: err.message });
    return;
  }
  const error = err as {
    type?: string;
    code?: string;
    constraint?: string;
    message?: string;
    name?: string;
  };
  if (error?.name === 'MulterError') {
    res.status(400).json({
      message:
        error.code === 'LIMIT_FILE_SIZE'
          ? 'Cada archivo debe pesar como máximo 2 MB'
          : 'Puede adjuntar hasta 10 archivos PDF',
    });
    return;
  }
  if (error?.type === 'entity.parse.failed') {
    res.status(400).json({ message: 'Datos no válidos' });
    return;
  }
  // P0001: una regla de la base de datos impidió la acción
  if (error?.code === 'P0001') {
    res.status(409).json({ message: error.message });
    return;
  }
  // 23505: dato repetido
  if (error?.code === '23505') {
    res.status(409).json({
      message: error.constraint?.startsWith('personas_ci')
        ? 'Ya existe una persona registrada con ese carnet'
        : 'Ese dato ya está registrado',
    });
    return;
  }
  console.error(err);
  res.status(500).json({ message: 'Error interno del servidor' });
}
