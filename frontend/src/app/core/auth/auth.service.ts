// Maneja la sesión: ingresar, consultar y salir
import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, catchError, map, of, tap } from 'rxjs';
import { API_URL } from '../config';
import { RespuestaLogin, Usuario } from './auth.models';

// sessionStorage: la sesión se borra al cerrar la pestaña
const CLAVE_TOKEN = 'sadm6.token';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly usuarioActual = signal<Usuario | null>(null);

  readonly usuario = this.usuarioActual.asReadonly();
  readonly aviso = signal('');

  get token(): string | null {
    return sessionStorage.getItem(CLAVE_TOKEN);
  }

  iniciarSesion(usuario: string, contrasena: string): Observable<Usuario> {
    return this.abrirSesion('login', { usuario, contrasena });
  }

  cambiarContrasena(actual: string, nueva: string): Observable<Usuario> {
    return this.abrirSesion('cambiar-contrasena', { actual, nueva });
  }

  private abrirSesion(ruta: string, datos: object): Observable<Usuario> {
    return this.http.post<RespuestaLogin>(`${API_URL}/auth/${ruta}`, datos).pipe(
      tap((respuesta) => {
        sessionStorage.setItem(CLAVE_TOKEN, respuesta.token);
        this.usuarioActual.set(respuesta.usuario);
        this.aviso.set('');
      }),
      map((respuesta) => respuesta.usuario),
    );
  }

  obtenerSesion(): Observable<Usuario> {
    const usuario = this.usuarioActual();
    if (usuario) {
      return of(usuario);
    }
    return this.http
      .get<Usuario>(`${API_URL}/auth/sesion`)
      .pipe(tap((datos) => this.usuarioActual.set(datos)));
  }

  cerrarSesion(): void {
    this.http
      .post<void>(`${API_URL}/auth/logout`, {})
      .pipe(catchError(() => of(undefined)))
      .subscribe(() => {
        this.olvidarSesion();
        void this.router.navigateByUrl('/login');
      });
  }

  olvidarSesion(): void {
    sessionStorage.removeItem(CLAVE_TOKEN);
    this.usuarioActual.set(null);
  }
}
