// Ventana de "¿Está seguro?" para acciones sin motivo
import { Component, inject } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideArchive, lucideCircleAlert } from '@ng-icons/lucide';
import { BrnDialogRef, injectBrnDialogContext } from '@spartan-ng/brain/dialog';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';

export interface DatosConfirmar {
  titulo: string;
  mensaje: string;
  boton: string;
  icono?: string;
}

@Component({
  selector: 'app-dialogo-confirmar',
  imports: [NgIcon, HlmDialogImports, HlmButtonImports],
  providers: [provideIcons({ lucideArchive, lucideCircleAlert })],
  template: `
    <div hlmDialogHeader>
      <div class="flex items-center gap-3">
        <span class="bg-primary/10 text-primary flex size-9 shrink-0 items-center justify-center rounded-full">
          <ng-icon [name]="datos.icono ?? 'lucideCircleAlert'" class="text-lg" />
        </span>
        <h3 hlmDialogTitle>{{ datos.titulo }}</h3>
      </div>
      <p hlmDialogDescription>{{ datos.mensaje }}</p>
    </div>
    <div hlmDialogFooter>
      <button hlmBtn variant="outline" type="button" (click)="responder(false)">Cancelar</button>
      <button hlmBtn type="button" (click)="responder(true)">{{ datos.boton }}</button>
    </div>
  `,
})
export class DialogoConfirmar {
  protected readonly datos = injectBrnDialogContext<DatosConfirmar>();
  private readonly ventana = inject<BrnDialogRef<boolean>>(BrnDialogRef);

  protected responder(si: boolean): void {
    this.ventana.close(si);
  }
}
