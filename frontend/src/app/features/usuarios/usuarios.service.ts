// Peticiones al backend sobre usuarios
import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { API_URL } from '../../core/config';
import {
  DatosPersona,
  DatosUsuarioNuevo,
  FichaUsuario,
  PaginaUsuarios,
  RolOpcion,
} from './usuarios.models';

@Injectable({ providedIn: 'root' })
export class UsuariosService {
  private readonly http = inject(HttpClient);
  private readonly url = `${API_URL}/usuarios`;

  // Mensaje que se muestra al volver a la lista
  readonly aviso = signal('');

  opciones() {
    return this.http.get<{ roles: RolOpcion[] }>(`${this.url}/opciones`);
  }

  listar(buscar: string, pagina: number) {
    return this.http.get<PaginaUsuarios>(`${this.url}/`, { params: { buscar, pagina } });
  }

  obtener(id: string) {
    return this.http.get<FichaUsuario>(`${this.url}/${id}`);
  }

  crear(datos: DatosUsuarioNuevo) {
    return this.http.post<FichaUsuario>(`${this.url}/`, datos);
  }

  modificar(id: string, datos: DatosPersona) {
    return this.http.put<FichaUsuario>(`${this.url}/${id}`, datos);
  }

  cambiarEstado(id: string, activo: boolean) {
    return this.http.patch<FichaUsuario>(`${this.url}/${id}/estado`, { activo });
  }

  restablecer(id: string, contrasena: string) {
    return this.http.post<void>(`${this.url}/${id}/contrasena`, { contrasena });
  }
}
