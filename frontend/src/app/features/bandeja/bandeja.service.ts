// Peticiones al backend sobre derivaciones y bandejas
import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { API_URL } from '../../core/config';
import { OpcionesDerivacion, PestanaBandeja, RespuestaBandeja } from './bandeja.models';

@Injectable({ providedIn: 'root' })
export class BandejaService {
  private readonly http = inject(HttpClient);
  private readonly url = `${API_URL}/derivaciones`;

  // Mensaje que se muestra al volver a la bandeja
  readonly aviso = signal('');

  bandeja(pestana: PestanaBandeja) {
    return this.http.get<RespuestaBandeja>(`${this.url}/bandeja/${pestana}`);
  }

  opciones(idHoja: number) {
    return this.http.get<OpcionesDerivacion>(`${this.url}/opciones`, { params: { idHoja } });
  }

  derivar(datos: FormData) {
    return this.http.post<{ id: number; nroPaso: number }>(`${this.url}/`, datos);
  }

  aceptar(ids: number[]) {
    return this.http.post<{ aceptadas: number; omitidas: number }>(`${this.url}/aceptar`, { ids });
  }

  rechazar(id: number, motivo: string) {
    return this.http.post<void>(`${this.url}/${id}/rechazar`, { motivo });
  }

  retractar(id: number, motivo: string) {
    return this.http.post<void>(`${this.url}/${id}/retractar`, { motivo });
  }

  registrarRetorno(id: number, observacionRetorno: string) {
    return this.http.post<void>(`${this.url}/${id}/retorno`, { observacionRetorno });
  }
}
