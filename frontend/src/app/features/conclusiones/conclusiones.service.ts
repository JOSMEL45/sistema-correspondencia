// Peticiones al backend sobre conclusión, archivo y desconclusión
import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { API_URL } from '../../core/config';
import { OpcionesDerivacion } from '../bandeja/bandeja.models';
import { PestanaConclusion, RespuestaConclusiones } from './conclusiones.models';

@Injectable({ providedIn: 'root' })
export class ConclusionesService {
  private readonly http = inject(HttpClient);
  private readonly url = `${API_URL}/conclusiones`;

  readonly aviso = signal('');

  listar(pestana: PestanaConclusion) {
    return this.http.get<RespuestaConclusiones>(`${this.url}/lista/${pestana}`);
  }

  concluir(idHoja: number, motivo: string) {
    return this.http.post<void>(`${this.url}/concluir`, { idHoja, motivo });
  }

  enviarArchivo(idHoja: number) {
    return this.http.post<void>(`${this.url}/enviar-archivo`, { idHoja });
  }

  archivar(idHoja: number, fojas: number, observacion: string) {
    return this.http.post<void>(`${this.url}/archivar`, { idHoja, fojas, observacion });
  }

  opcionesDesconclusion(idHoja: number) {
    return this.http.get<OpcionesDerivacion>(`${this.url}/desconcluir/opciones`, {
      params: { idHoja },
    });
  }

  desconcluirEnDespacho(idHoja: number, motivo: string) {
    return this.http.post<void>(`${this.url}/desconcluir-despacho`, { idHoja, motivo });
  }

  desconcluir(datos: FormData) {
    return this.http.post<void>(`${this.url}/desconcluir`, datos);
  }
}
