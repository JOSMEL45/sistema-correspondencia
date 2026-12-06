import { DatePipe } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { duracion } from '../../core/plazo';
import { AlertasService, ItemAlerta } from './alertas.service';

@Component({
  selector: 'app-alertas',
  imports: [RouterLink, DatePipe],
  templateUrl: './alertas.html',
  styleUrl: './alertas.css',
})
export class AlertasPagina {
  private readonly servicio = inject(AlertasService);
  protected readonly datos = this.servicio.datos;
  protected readonly duracion = duracion;

  protected readonly grupos = computed(() => {
    const items = this.datos()?.items ?? [];
    const de = (grupo: ItemAlerta['grupo']) => items.filter((i) => i.grupo === grupo);
    return [
      { titulo: 'Mis pendientes', ayuda: 'Hojas que usted debe aceptar o atender.', items: de('mias') },
      {
        titulo: 'Enviadas por mí y todavía sin aceptar',
        ayuda: 'Puede llamar a la persona o retractar la derivación.',
        items: de('enviadas'),
      },
      { titulo: 'Mi equipo', ayuda: 'Hojas de los técnicos de su unidad.', items: de('equipo') },
    ].filter((g) => g.items.length > 0);
  });

  constructor() {
    this.servicio.refrescar();
  }

  protected tiempo(i: ItemAlerta): string {
    if (i.situacion === 'vencida') {
      return `Vencida hace ${duracion(i.segundosAtraso)}`;
    }
    return i.situacion === 'por_vencer'
      ? `Por vencer: quedan ${duracion(i.segundosRestantes)}`
      : `A tiempo: quedan ${duracion(i.segundosRestantes)}`;
  }

  protected accion(i: ItemAlerta): string {
    return i.estado === 'derivada' ? 'Aceptar' : 'Atender';
  }
}
