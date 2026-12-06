// Ventana que pide un motivo antes de una acción (rechazar, retractar, concluir, desconcluir)
import { Component, inject } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideCircleCheck,
  lucideReply,
  lucideRotateCcw,
  lucideTriangleAlert,
  lucideUndo2,
} from '@ng-icons/lucide';
import { BrnDialogRef, injectBrnDialogContext } from '@spartan-ng/brain/dialog';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';
import { HlmLabelImports } from '@spartan-ng/helm/label';
import { HlmTextareaImports } from '@spartan-ng/helm/textarea';

export interface DatosMotivo {
  titulo: string;
  explicacion: string;
  boton: string;
  icono?: string;
  etiqueta?: string;
  ejemplo?: string;
  peligro?: boolean;
  /** Si es true, se puede confirmar sin escribir nada */
  opcional?: boolean;
}

@Component({
  selector: 'app-dialogo-motivo',
  imports: [ReactiveFormsModule, NgIcon, HlmDialogImports, HlmButtonImports, HlmLabelImports, HlmTextareaImports],
  providers: [provideIcons({ lucideUndo2, lucideReply, lucideCircleCheck, lucideRotateCcw, lucideTriangleAlert })],
  template: `
    <div hlmDialogHeader>
      <div class="flex items-center gap-3">
        @if (datos.icono) {
          <span
            class="flex size-9 shrink-0 items-center justify-center rounded-full"
            [class]="datos.peligro ? 'bg-destructive/10 text-destructive' : 'bg-primary/10 text-primary'"
          >
            <ng-icon [name]="datos.icono" class="text-lg" />
          </span>
        }
        <h3 hlmDialogTitle>{{ datos.titulo }}</h3>
      </div>
      <p hlmDialogDescription>{{ datos.explicacion }}</p>
    </div>

    <div class="grid gap-2">
      <label hlmLabel for="motivo-dialogo">{{ datos.etiqueta ?? 'Motivo' }}</label>
      <textarea
        hlmTextarea
        id="motivo-dialogo"
        class="min-h-24"
        [formControl]="motivo"
        maxlength="500"
        [placeholder]="datos.ejemplo ?? ''"
        (keydown.control.enter)="confirmar()"
      ></textarea>
      @if (motivo.touched && motivo.invalid) {
        <p class="text-destructive text-xs">Escriba al menos 5 letras.</p>
      } @else {
        <p class="text-muted-foreground text-end text-xs">{{ motivo.value.length }} / 500</p>
      }
    </div>

    <div hlmDialogFooter>
      <button hlmBtn variant="outline" type="button" (click)="cancelar()">Cancelar</button>
      <button hlmBtn type="button" [variant]="datos.peligro ? 'destructive' : 'default'" (click)="confirmar()">
        {{ datos.boton }}
      </button>
    </div>
  `,
})
export class DialogoMotivo {
  protected readonly datos = injectBrnDialogContext<DatosMotivo>();
  private readonly ventana = inject<BrnDialogRef<string>>(BrnDialogRef);
  protected readonly motivo = inject(NonNullableFormBuilder).control(
    '',
    this.datos.opcional ? [] : [Validators.required, Validators.minLength(5)],
  );

  protected cancelar(): void {
    this.ventana.close();
  }

  protected confirmar(): void {
    const texto = this.motivo.value.trim();
    if (this.datos.opcional) {
      // Sin texto devuelve un espacio, para distinguirlo de "Cancelar"
      this.ventana.close(texto || ' ');
      return;
    }
    if (texto.length < 5) {
      this.motivo.markAsTouched();
      this.motivo.setErrors({ minlength: true });
      return;
    }
    this.ventana.close(texto);
  }
}
