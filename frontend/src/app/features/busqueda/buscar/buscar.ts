import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { mensajeDeError } from '../../../core/http/mensaje-error';
import { ESTADOS_PASO } from '../../bandeja/bandeja.models';
import { CATEGORIAS, ESTADOS } from '../../hojas/hojas.models';
import { ResultadoBusqueda, ResultadoCodigo } from '../busqueda.models';
import { BusquedaService } from '../busqueda.service';
import { UbicacionTarjeta } from '../ubicacion/ubicacion';

@Component({
  selector: 'app-buscar',
  imports: [ReactiveFormsModule, RouterLink, DatePipe, UbicacionTarjeta],
  templateUrl: './buscar.html',
  styleUrl: './buscar.css',
})
export class Buscar {
  private readonly servicio = inject(BusquedaService);

  protected readonly estados = ESTADOS;
  protected readonly estadosPaso = ESTADOS_PASO;
  protected readonly categorias = CATEGORIAS;
  protected readonly tipos = signal<{ id: number; nombre: string }[]>([]);

  protected readonly codigo = signal('');
  protected readonly resultadoCodigo = signal<ResultadoCodigo | null>(null);
  protected readonly errorCodigo = signal('');

  protected readonly resultados = signal<ResultadoBusqueda | null>(null);
  protected readonly error = signal('');
  protected readonly filtros = inject(NonNullableFormBuilder).group({
    texto: '',
    estado: '',
    idTipo: 0,
    categoria: '',
    desde: '',
    hasta: '',
  });

  protected readonly paginas = computed(() => {
    const r = this.resultados();
    return r ? Math.max(1, Math.ceil(r.total / r.porPagina)) : 1;
  });

  constructor() {
    this.servicio.opciones().subscribe({ next: ({ tipos }) => this.tipos.set(tipos) });

    // El buscador de la barra superior abre esta pantalla con ?codigo=...
    inject(ActivatedRoute)
      .queryParamMap.pipe(takeUntilDestroyed())
      .subscribe((parametros) => {
        const codigo = (parametros.get('codigo') ?? '').trim();
        this.codigo.set(codigo);
        this.resultadoCodigo.set(null);
        this.errorCodigo.set('');
        if (codigo) {
          this.servicio.porCodigo(codigo).subscribe({
            next: (r) => this.resultadoCodigo.set(r),
            error: (error: HttpErrorResponse) => this.errorCodigo.set(mensajeDeError(error)),
          });
        }
      });
  }

  protected buscar(pagina: number): void {
    this.servicio.buscar(this.filtros.getRawValue(), pagina).subscribe({
      next: (r) => {
        this.error.set('');
        this.resultados.set(r);
      },
      error: (error: HttpErrorResponse) => this.error.set(mensajeDeError(error)),
    });
  }

  protected limpiar(): void {
    this.filtros.reset();
    this.resultados.set(null);
    this.error.set('');
  }
}
