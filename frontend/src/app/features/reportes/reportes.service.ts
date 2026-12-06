// Peticiones al backend de reportes
import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { API_URL } from '../../core/config';

export interface OpcionesReportes {
  unidades: { id: number; nombre: string; idPadre: number | null }[];
  acciones: string[];
  verHistorial: boolean;
}

export interface Resumen {
  estados: { estado: string; cantidad: number }[];
  tipos: { tipo: string; cantidad: number }[];
  porUnidad: {
    unidad: string;
    recibidas: number;
    aceptadas: number;
    rechazadas: number;
    pendientes: number;
    diasPromedioAceptar: number | null;
    diasPromedioAtender: number | null;
    conAtraso: number;
    porcentajeATiempo: number;
  }[];
}

export interface Incumplimiento {
  nroTramite: string;
  idHoja: number;
  nroPaso: number;
  estado: string;
  de: string;
  unidadOrigen: string;
  para: string;
  unidadDestino: string;
  fechaEnvio: string;
  limiteAceptacion: string;
  fechaRespuesta: string | null;
  atrasoAceptacion: number;
  limiteAtencion: string | null;
  fechaCierre: string | null;
  atrasoAtencion: number;
}

export interface FilaHistorial {
  id: number;
  fecha: string;
  persona: string | null;
  usuario: string | null;
  cargo: string | null;
  unidad: string | null;
  accion: string;
  tabla: string | null;
  nroTramite: string | null;
  idHoja: number | null;
  detalle: Record<string, unknown> | null;
}

@Injectable({ providedIn: 'root' })
export class ReportesService {
  private readonly http = inject(HttpClient);
  private readonly url = `${API_URL}/reportes`;

  opciones() {
    return this.http.get<OpcionesReportes>(`${this.url}/opciones`);
  }

  resumen(desde: string, hasta: string, idUnidad: number) {
    return this.http.get<Resumen>(`${this.url}/resumen`, { params: { desde, hasta, idUnidad } });
  }

  incumplimientos(desde: string, hasta: string, idUnidad: number) {
    return this.http.get<{ filas: Incumplimiento[] }>(`${this.url}/incumplimientos`, {
      params: { desde, hasta, idUnidad },
    });
  }

  historial(desde: string, hasta: string, texto: string, accion: string, pagina: number) {
    return this.http.get<{ total: number; pagina: number; porPagina: number; filas: FilaHistorial[] }>(
      `${this.url}/historial`,
      { params: { desde, hasta, texto, accion, pagina } },
    );
  }
}
