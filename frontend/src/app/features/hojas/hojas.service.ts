// Peticiones al backend sobre hojas de ruta
import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { API_URL } from '../../core/config';
import { DetalleHoja, OpcionesHoja, OrdenHojas, PaginaHojas, Pestana } from './hojas.models';

@Injectable({ providedIn: 'root' })
export class HojasService {
  private readonly http = inject(HttpClient);
  private readonly url = `${API_URL}/hojas`;

  opciones() {
    return this.http.get<OpcionesHoja>(`${this.url}/opciones`);
  }

  listar(pestana: Pestana, buscar: string, pagina: number, orden: OrdenHojas = 'reciente') {
    return this.http.get<PaginaHojas>(`${this.url}/`, { params: { pestana, buscar, pagina, orden } });
  }

  obtener(id: number) {
    return this.http.get<DetalleHoja>(`${this.url}/${id}`);
  }

  crear(datos: FormData) {
    return this.http.post<{ id: number; nroTramite: string }>(`${this.url}/`, datos);
  }

  anular(id: number, motivo: string) {
    return this.http.patch<void>(`${this.url}/${id}/anular`, { motivo });
  }

  fotos(id: number) {
    return this.http.get<{ idDerivacion: number; url: string }[]>(`${this.url}/${id}/fotos`);
  }

  enlaceDocumento(id: number, idDocumento: number) {
    return this.http.get<{ url: string }>(`${this.url}/${id}/documentos/${idDocumento}`);
  }
}
