// Alertas preventivas: se consultan al navegar y cada 2 minutos
import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { API_URL } from '../../core/config';
import { PersonaResumen } from '../bandeja/bandeja.models';

export interface ItemAlerta {
  id: number;
  idHoja: number;
  nroTramite: string;
  referencia: string;
  categoria: string;
  estado: 'derivada' | 'recibida';
  plazoDias: number;
  limite: string;
  segundosRestantes: number;
  segundosAtraso: number;
  grupo: 'mias' | 'enviadas' | 'equipo';
  situacion: 'a_tiempo' | 'vencida' | 'por_vencer';
  remitente: PersonaResumen;
  destinatario: PersonaResumen;
}

export interface Alertas {
  items: ItemAlerta[];
  resumen: {
    porAceptar: number;
    porAtender: number;
    vencidas: number;
    porVencer: number;
    enviadasVencidas: number;
    equipoVencidas: number;
    porVerificar: number;
    porArchivar: number;
  };
}

@Injectable({ providedIn: 'root' })
export class AlertasService {
  private readonly http = inject(HttpClient);
  readonly datos = signal<Alertas | null>(null);

  // Número que se muestra en la barra superior
  readonly total = computed(() => {
    const r = this.datos()?.resumen;
    if (!r) {
      return 0;
    }
    // Todos los pendientes propios, más los avisos de enviadas, equipo, verificar y archivar
    return (
      r.porAceptar + r.porAtender + r.enviadasVencidas + r.equipoVencidas + r.porVerificar + r.porArchivar
    );
  });
  readonly hayPorVencer = computed(() => (this.datos()?.resumen.porVencer ?? 0) > 0);
  readonly hayVencidas = computed(() => {
    const r = this.datos()?.resumen;
    return !!r && r.vencidas + r.enviadasVencidas + r.equipoVencidas > 0;
  });

  refrescar(): void {
    this.http.get<Alertas>(`${API_URL}/alertas`).subscribe({
      next: (datos) => this.datos.set(datos),
      error: () => undefined,
    });
  }

  limpiar(): void {
    this.datos.set(null);
  }
}
