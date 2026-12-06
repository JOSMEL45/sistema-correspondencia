// Peticiones al backend para buscar hojas de ruta
import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { API_URL } from '../../core/config';
import { FiltrosBusqueda, ResultadoBusqueda, ResultadoCodigo } from './busqueda.models';

@Injectable({ providedIn: 'root' })
export class BusquedaService {
  private readonly http = inject(HttpClient);
  private readonly url = `${API_URL}/busqueda`;

  porCodigo(codigo: string) {
    return this.http.get<ResultadoCodigo>(`${this.url}/codigo/${encodeURIComponent(codigo)}`);
  }

  opciones() {
    return this.http.get<{ tipos: { id: number; nombre: string }[] }>(`${this.url}/opciones`);
  }

  buscar(filtros: FiltrosBusqueda, pagina: number) {
    return this.http.get<ResultadoBusqueda>(`${this.url}/`, {
      params: { ...filtros, pagina },
    });
  }
}
