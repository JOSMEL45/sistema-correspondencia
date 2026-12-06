import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { NgTemplateOutlet } from '@angular/common';
import { Router } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideFilePlus, lucideFileText, lucideUpload, lucideX } from '@ng-icons/lucide';
import { BrnDialogRef } from '@spartan-ng/brain/dialog';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmLabelImports } from '@spartan-ng/helm/label';
import { HlmTextareaImports } from '@spartan-ng/helm/textarea';
import { finalize } from 'rxjs';
import { mensajeDeError } from '../../../core/http/mensaje-error';
import { OpcionesHoja, tamanoLegible } from '../hojas.models';
import { HojasService } from '../hojas.service';

const DOS_MB = 2 * 1024 * 1024;
const MAX_ARCHIVOS = 10;

@Component({
  selector: 'app-nueva-hoja',
  imports: [
    ReactiveFormsModule,
    NgTemplateOutlet,
    NgIcon,
    HlmButtonImports,
    HlmDialogImports,
    HlmInputImports,
    HlmLabelImports,
    HlmTextareaImports,
  ],
  providers: [provideIcons({ lucideFilePlus, lucideFileText, lucideUpload, lucideX })],
  templateUrl: './nueva-hoja.html',
})
export class NuevaHoja {
  private readonly servicio = inject(HojasService);
  private readonly router = inject(Router);
  // Si se abrió como ventana flotante, aquí está la ventana; si es la página, es null
  private readonly ventana = inject(BrnDialogRef, { optional: true });
  protected readonly enDialogo = this.ventana !== null;

  protected readonly opciones = signal<OpcionesHoja | null>(null);
  protected readonly archivos = signal<File[]>([]);
  protected readonly enviando = signal(false);
  protected readonly error = signal('');
  protected readonly tamano = tamanoLegible;

  protected readonly formulario = inject(NonNullableFormBuilder).group({
    idTipoTramite: [0, Validators.min(1)],
    cite: [''],
    referencia: ['', [Validators.required, Validators.minLength(3)]],
    procedencia: [''],
    descripcion: [''],
    observacion: [''],
    categoria: ['rutinario'],
    remitenteContacto: ['', Validators.pattern(/^[0-9]{7,8}$/)],
  });

  constructor() {
    this.servicio.opciones().subscribe({
      next: (opciones) => {
        this.opciones.set(opciones);
        this.formulario.controls.remitenteContacto.setValue(opciones.remitente.contacto ?? '');
      },
      error: (error: HttpErrorResponse) => this.error.set(mensajeDeError(error)),
    });
  }

  protected elegirArchivos(evento: Event): void {
    const entrada = evento.target as HTMLInputElement;
    const elegidos = Array.from(entrada.files ?? []);
    entrada.value = '';
    const noPdf = elegidos.find((a) => !a.name.toLowerCase().endsWith('.pdf'));
    const pesado = elegidos.find((a) => a.size > DOS_MB);
    if (noPdf) {
      this.error.set(`"${noPdf.name}" no es un PDF.`);
    } else if (pesado) {
      this.error.set(`"${pesado.name}" pesa más de 2 MB.`);
    } else if (this.archivos().length + elegidos.length > MAX_ARCHIVOS) {
      this.error.set(`Puede adjuntar hasta ${MAX_ARCHIVOS} archivos.`);
    } else {
      this.error.set('');
      this.archivos.update((lista) => [...lista, ...elegidos]);
    }
  }

  protected cancelar(): void {
    if (this.ventana) {
      this.ventana.close();
    } else {
      void this.router.navigate(['/hojas']);
    }
  }

  protected quitar(indice: number): void {
    this.archivos.update((lista) => lista.filter((_, i) => i !== indice));
  }

  protected guardar(): void {
    if (this.enviando()) {
      return;
    }
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      this.error.set('Revise los campos marcados en rojo.');
      return;
    }
    const datos = new FormData();
    for (const [campo, valor] of Object.entries(this.formulario.getRawValue())) {
      datos.append(campo, String(valor));
    }
    for (const archivo of this.archivos()) {
      datos.append('documentos', archivo, archivo.name);
    }

    this.error.set('');
    this.enviando.set(true);
    this.servicio
      .crear(datos)
      .pipe(finalize(() => this.enviando.set(false)))
      .subscribe({
        next: (hoja) => {
          this.ventana?.close(hoja.id);
          void this.router.navigate(['/hojas', hoja.id], { queryParams: { creada: 1 } });
        },
        error: (error: HttpErrorResponse) => this.error.set(mensajeDeError(error)),
      });
  }
}
