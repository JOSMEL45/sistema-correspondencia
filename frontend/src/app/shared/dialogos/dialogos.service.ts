// Atajos para abrir las ventanas (spartan/ui Dialog) y recibir la respuesta
import { Injectable, inject } from '@angular/core';
import { HlmDialogService } from '@spartan-ng/helm/dialog';
import { Observable, map } from 'rxjs';
import { DatosConfirmar, DialogoConfirmar } from './dialogo-confirmar';
import { DatosMotivo, DialogoMotivo } from './dialogo-motivo';

@Injectable({ providedIn: 'root' })
export class DialogosService {
  private readonly dialogo = inject(HlmDialogService);

  /** Devuelve el motivo escrito, o null si se canceló */
  motivo(datos: DatosMotivo): Observable<string | null> {
    return this.dialogo
      .open<string, DatosMotivo>(DialogoMotivo, { context: datos, contentClass: 'sm:max-w-lg' })
      .closed$.pipe(map((motivo) => (motivo ? motivo : null)));
  }

  /** Devuelve true solo si se pulsó el botón de confirmar */
  confirmar(datos: DatosConfirmar): Observable<boolean> {
    return this.dialogo
      .open<boolean, DatosConfirmar>(DialogoConfirmar, { context: datos, showCloseButton: false })
      .closed$.pipe(map((si) => si === true));
  }
}
