// Abre "Crear hoja de ruta" como ventana flotante
import { Injectable, inject } from '@angular/core';
import { HlmDialogService } from '@spartan-ng/helm/dialog';
import { NuevaHoja } from './nueva-hoja';

@Injectable({ providedIn: 'root' })
export class HojasDialogoService {
  private readonly dialogo = inject(HlmDialogService);

  abrir(): void {
    this.dialogo.open(NuevaHoja, {
      contentClass: 'sm:max-w-3xl max-h-[92dvh] overflow-y-auto',
    });
  }
}
