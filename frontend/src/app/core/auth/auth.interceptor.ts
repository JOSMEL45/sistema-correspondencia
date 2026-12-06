// Agrega el token a cada petición enviada al backend
import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { API_URL } from '../config';
import { AuthService } from './auth.service';

export const authInterceptor: HttpInterceptorFn = (peticion, siguiente) => {
  // El token nunca se envía a otras direcciones
  if (!peticion.url.startsWith(`${API_URL}/`)) {
    return siguiente(peticion);
  }

  const auth = inject(AuthService);
  const router = inject(Router);
  const token = auth.token;
  const conToken = token
    ? peticion.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
    : peticion;

  return siguiente(conToken).pipe(
    catchError((error: HttpErrorResponse) => {
      const esIngresoOSalida = /\/auth\/(login|logout)$/.test(peticion.url);
      if (error.status === 401 && token && !esIngresoOSalida) {
        auth.olvidarSesion();
        auth.aviso.set('Su sesión expiró. Inicie sesión nuevamente.');
        void router.navigateByUrl('/login');
      }
      return throwError(() => error);
    }),
  );
};
