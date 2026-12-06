import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { mensajeDeError } from '../../../core/http/mensaje-error';
import {
  FilaConclusion,
  NOMBRES_PESTANAS,
  PestanaConclusion,
  RespuestaConclusiones,
} from '../conclusiones.models';
import { ConclusionesService } from '../conclusiones.service';

@Component({
  selector: 'app-conclusiones',
  imports: [ReactiveFormsModule, RouterLink, DatePipe],
  templateUrl: './conclusiones.html',
  styleUrl: './conclusiones.css',
})
export class Conclusiones {
  private readonly servicio = inject(ConclusionesService);
  private readonly router = inject(Router);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly usuario = inject(AuthService).usuario;

  protected readonly esArchivista = computed(
    () => this.usuario()?.rol === 'Tecnico' && !!this.usuario()?.esArchivo,
  );
  // El jefe ve lo que concluyó; el Archivista, lo que debe archivar y lo archivado
  protected readonly pestanas = computed<PestanaConclusion[]>(() =>
    this.esArchivista() ? ['por_archivar', 'archivados'] : ['concluidos'],
  );
  protected readonly nombres = NOMBRES_PESTANAS;
  protected readonly titulo = computed(() => (this.esArchivista() ? 'Archivo' : 'Concluidos'));

  protected readonly pestana = signal<PestanaConclusion>('concluidos');
  protected readonly datos = signal<RespuestaConclusiones | null>(null);
  protected readonly error = signal('');
  protected readonly exito = signal(this.servicio.aviso());
  protected readonly archivando = signal<FilaConclusion | null>(null);
  protected readonly formArchivo = this.fb.group({ fojas: [0], observacion: [''] });

  constructor() {
    this.servicio.aviso.set('');
    inject(ActivatedRoute)
      .queryParamMap.pipe(takeUntilDestroyed())
      .subscribe((parametros) => {
        const pedida = parametros.get('pestana') as PestanaConclusion;
        this.pestana.set(this.pestanas().includes(pedida) ? pedida : this.pestanas()[0]);
        this.cargar();
      });
  }

  protected cambiarPestana(pestana: PestanaConclusion): void {
    this.exito.set('');
    void this.router.navigate([], { queryParams: { pestana } });
  }

  protected cargar(): void {
    this.archivando.set(null);
    this.servicio.listar(this.pestana()).subscribe({
      next: (datos) => this.datos.set(datos),
      error: (error: HttpErrorResponse) => this.error.set(mensajeDeError(error)),
    });
  }

  protected abrirArchivo(fila: FilaConclusion): void {
    this.error.set('');
    this.exito.set('');
    this.formArchivo.reset();
    this.archivando.set(fila);
  }

  protected archivar(): void {
    const fila = this.archivando();
    const { fojas, observacion } = this.formArchivo.getRawValue();
    if (!fila) {
      return;
    }
    if (!Number.isInteger(fojas) || fojas < 1) {
      this.error.set('Escriba la cantidad de fojas (mínimo 1).');
      return;
    }
    this.servicio.archivar(fila.idHoja, fojas, observacion.trim()).subscribe({
      next: () => {
        this.error.set('');
        this.exito.set(`Hoja ${fila.nroTramite} archivada con ${fojas} fojas.`);
        this.cargar();
      },
      error: (error: HttpErrorResponse) => this.error.set(mensajeDeError(error)),
    });
  }
}
