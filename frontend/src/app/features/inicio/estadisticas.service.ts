// Peticiones al backend: estadísticas de la pantalla de inicio
import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { API_URL } from '../../core/config';

export interface EstadisticasInicio {
  anio: number;
  anios: number[];
  alcance: 'subalcaldia' | 'personal';
  actividad: { dia: string; total: number }[];
  totalActividad: number;
  porTipo: { tipo: string; total: number }[];
  totalHojas: number;
}

@Injectable({ providedIn: 'root' })
export class EstadisticasService {
  private readonly http = inject(HttpClient);

  inicio(anio: number) {
    return this.http.get<EstadisticasInicio>(`${API_URL}/estadisticas/inicio`, { params: { anio } });
  }
}
