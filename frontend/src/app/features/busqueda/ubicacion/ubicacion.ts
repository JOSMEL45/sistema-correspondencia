// Tarjeta "Dónde está ahora": se usa en la búsqueda y en el seguimiento
import { DatePipe } from '@angular/common';
import { Component, computed, input } from '@angular/core';
import { duracion, plazo } from '../../../core/plazo';
import { Ubicacion } from '../busqueda.models';

@Component({
  selector: 'app-ubicacion',
  imports: [DatePipe],
  templateUrl: './ubicacion.html',
  styleUrl: './ubicacion.css',
})
export class UbicacionTarjeta {
  readonly ubicacion = input.required<Ubicacion>();

  protected readonly tiempo = computed(() => {
    const u = this.ubicacion();
    if (u.segundosEnPausa !== null && u.segundosEnPausa > 0) {
      return { texto: `En pausa hace ${duracion(u.segundosEnPausa)} (días hábiles)`, semaforo: 'amarillo' };
    }
    if (u.plazoDias === null || u.segundosRestantes === null || u.segundosAtraso === null) {
      return null;
    }
    return plazo(u.segundosRestantes, u.segundosAtraso, u.plazoDias, 0);
  });
}
