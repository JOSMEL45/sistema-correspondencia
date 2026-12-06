// Guardas: deciden quién puede entrar a cada pantalla
import { HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { CanActivateFn, Router, UrlTree } from '@angular/router';
import { catchError, map, of } from 'rxjs';
import { mensajeDeError } from '../http/mensaje-error';
import { Usuario } from './auth.models';
import { AuthService } from './auth.service';

type Decision = (usuario: Usuario, router: Router) => boolean | UrlTree;

function conSesion(decidir: Decision): CanActivateFn {
  return () => {
    const auth = inject(AuthService);
    const router = inject(Router);
    const login = router.parseUrl('/login');

    if (!auth.token) {
      return login;
    }
    return auth.obtenerSesion().pipe(
      map((usuario) => decidir(usuario, router)),
      catchError((error: HttpErrorResponse) => {
        if (error.status === 403) {
          auth.olvidarSesion();
        }
        if (error.status !== 401) {
          auth.aviso.set(mensajeDeError(error));
        }
        return of(login);
      }),
    );
  };
}

export const requiereSesion = conSesion(() => true);

// Quien tiene una contraseña temporal primero debe cambiarla
export const requiereAcceso = conSesion((usuario, router) =>
  usuario.debeCambiarContrasena ? router.parseUrl('/cambiar-contrasena') : true,
);

export function requiereRol(...roles: string[]): CanActivateFn {
  return conSesion((usuario, router) => (roles.includes(usuario.rol) ? true : router.parseUrl('/')));
}

export const soloSinSesion: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (!auth.token) {
    return true;
  }
  return auth.obtenerSesion().pipe(
    map(() => router.parseUrl('/')),
    catchError(() => of(true)),
  );
};
