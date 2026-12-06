import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideArrowLeft,
  lucideArrowRight,
  lucideBuilding2,
  lucideCircleCheck,
  lucideClock,
  lucideEye,
  lucideFilePlus,
  lucideFileText,
  lucideImage,
  lucideList,
  lucidePaperclip,
  lucidePrinter,
  lucideTable,
  lucideArchive,
  lucideRotateCcw,
} from '@ng-icons/lucide';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmCardImports } from '@spartan-ng/helm/card';
import { AuthService } from '../../../core/auth/auth.service';
import { mensajeDeError } from '../../../core/http/mensaje-error';
import { duracion } from '../../../core/plazo';
import { ESTADOS_PASO } from '../../bandeja/bandeja.models';
import { Ubicacion } from '../../busqueda/busqueda.models';
import { BusquedaService } from '../../busqueda/busqueda.service';
import { UbicacionTarjeta } from '../../busqueda/ubicacion/ubicacion';
import { CATEGORIAS, DetalleHoja, Documento, ESTADOS, tamanoLegible } from '../hojas.models';
import { HojasService } from '../hojas.service';

type Pestana = 'seguimiento' | 'documentos' | 'adjuntos';

// Color de la etiqueta de estado de cada paso
const TONO_PASO: Record<string, string> = {
  derivada: 'border-warning/40 bg-warning/15 text-[#8a5a00] dark:text-warning',
  recibida: 'border-primary/30 bg-primary/10 text-primary',
  atendida: 'border-success/30 bg-success/10 text-success',
  concluida: 'border-success/30 bg-success/10 text-success',
  rechazada: 'border-destructive/30 bg-destructive/10 text-destructive',
  retractada: 'border-border bg-muted text-muted-foreground',
  externa: 'border-[#0a9396]/30 bg-[#0a9396]/10 text-[#0a9396] dark:text-[#5fd3d5]',
  retornada: 'border-border bg-muted text-foreground',
};

@Component({
  selector: 'app-detalle-hoja',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    DatePipe,
    UbicacionTarjeta,
    NgIcon,
    HlmButtonImports,
    HlmBadgeImports,
    HlmCardImports,
  ],
  providers: [
    provideIcons({
      lucideArrowLeft,
      lucideArrowRight,
      lucidePrinter,
      lucideList,
      lucideTable,
      lucideFileText,
      lucidePaperclip,
      lucideClock,
      lucideFilePlus,
      lucideBuilding2,
      lucideCircleCheck,
      lucideEye,
      lucideImage,
      lucideArchive,
      lucideRotateCcw,
    }),
  ],
  templateUrl: './detalle-hoja.html',
  styleUrl: './detalle-hoja.css',
})
export class DetalleHojaPagina {
  private readonly servicio = inject(HojasService);
  private readonly busqueda = inject(BusquedaService);
  private readonly ruta = inject(ActivatedRoute).snapshot;
  private readonly id = Number(this.ruta.paramMap.get('id'));
  private readonly usuario = inject(AuthService).usuario;

  protected readonly estados = ESTADOS;
  protected readonly categorias = CATEGORIAS;
  protected readonly estadosPaso = ESTADOS_PASO;
  protected readonly tamano = tamanoLegible;
  protected readonly duracion = duracion;
  protected readonly volver = computed(() =>
    ['Despacho', 'Administrador'].includes(this.usuario()?.rol ?? '') ? '/hojas' : '/bandeja',
  );
  protected readonly hoja = signal<DetalleHoja | null>(null);
  protected readonly ubicacion = signal<Ubicacion | null>(null);
  protected readonly pestana = signal<Pestana>('seguimiento');
  // El seguimiento se ve en tarjetas o en tabla; al imprimir siempre sale la tabla
  protected readonly vista = signal<'tarjetas' | 'tabla'>('tarjetas');
  protected readonly tonoPaso = TONO_PASO;
  protected readonly fotos = signal<Map<number, string> | null>(null);
  protected readonly cargandoFotos = signal(false);
  protected readonly impresoEl = signal(new Date());
  protected readonly error = signal('');
  protected readonly exito = signal(this.ruta.queryParamMap.has('creada') ? 'Hoja de ruta creada.' : '');
  protected readonly anulando = signal(false);
  protected readonly motivo = inject(NonNullableFormBuilder).control('');

  protected readonly puedeAnular = computed(
    () => this.usuario()?.rol === 'Despacho' && this.hoja()?.estado === 'creada',
  );
  protected readonly documentos = computed(
    () => this.hoja()?.documentos.filter((d) => d.clase === 'documento') ?? [],
  );
  protected readonly adjuntos = computed(
    () => this.hoja()?.documentos.filter((d) => d.clase === 'respaldo') ?? [],
  );

  // Cada paso con el tiempo que pasó desde el paso anterior
  protected readonly pasos = computed(() => {
    const ruta = this.hoja()?.ruta ?? [];
    return ruta.map((paso, i) => ({
      ...paso,
      desdeAnterior:
        i === 0
          ? null
          : Math.max(0, (Date.parse(paso.fechaEnvio) - Date.parse(ruta[i - 1].fechaEnvio)) / 1000),
    }));
  });

  constructor() {
    this.cargar();
  }

  protected iniciales(nombre: string | undefined | null): string {
    const partes = (nombre ?? '').trim().split(/\s+/).filter(Boolean);
    return ((partes[0]?.charAt(0) ?? '') + (partes[1]?.charAt(0) ?? '')).toUpperCase();
  }

  protected readonly secciones = computed(() => [
    { clave: 'seguimiento' as Pestana, nombre: 'Seguimiento', icono: 'lucideClock', n: this.hoja()?.ruta.length ?? 0 },
    { clave: 'documentos' as Pestana, nombre: 'Documentos', icono: 'lucideFileText', n: this.documentos().length },
    { clave: 'adjuntos' as Pestana, nombre: 'Adjuntos', icono: 'lucidePaperclip', n: this.adjuntos().length },
  ]);

  // Tiempo entre la creación de la hoja y el primer envío
  protected readonly antesDelPrimero = computed(() => {
    const h = this.hoja();
    const primero = h?.ruta[0];
    return h && primero
      ? Math.max(0, (Date.parse(primero.fechaEnvio) - Date.parse(h.fechaIngreso)) / 1000)
      : null;
  });

  private cargar(): void {
    this.servicio.obtener(this.id).subscribe({
      next: (hoja) => {
        this.hoja.set(hoja);
        this.busqueda.porCodigo(hoja.nroTramite).subscribe({
          next: (r) => this.ubicacion.set(r.ubicacion),
        });
      },
      error: (error: HttpErrorResponse) => this.error.set(mensajeDeError(error)),
    });
  }

  protected mostrarFotos(): void {
    this.cargandoFotos.set(true);
    this.servicio.fotos(this.id).subscribe({
      next: (lista) => {
        this.cargandoFotos.set(false);
        this.fotos.set(new Map(lista.map((f) => [f.idDerivacion, f.url])));
      },
      error: (error: HttpErrorResponse) => {
        this.cargandoFotos.set(false);
        this.error.set(mensajeDeError(error));
      },
    });
  }

  protected imprimir(): void {
    this.impresoEl.set(new Date());
    this.pestana.set('seguimiento');
    // Espera a que se dibuje la pestaña de seguimiento antes de abrir la impresión
    setTimeout(() => window.print(), 100);
  }

  protected ver(documento: Documento): void {
    // La pestaña se abre antes de pedir el enlace, para que el navegador no la bloquee
    const ventana = window.open('', '_blank');
    this.servicio.enlaceDocumento(this.id, documento.id).subscribe({
      next: ({ url }) => {
        if (ventana) {
          ventana.opener = null;
          ventana.location.href = url;
        } else {
          window.location.href = url;
        }
      },
      error: (error: HttpErrorResponse) => {
        ventana?.close();
        this.error.set(mensajeDeError(error));
      },
    });
  }

  protected anular(): void {
    const motivo = this.motivo.value.trim();
    if (motivo.length < 5) {
      this.error.set('Escriba el motivo de la anulación (mínimo 5 caracteres).');
      return;
    }
    this.servicio.anular(this.id, motivo).subscribe({
      next: () => {
        this.anulando.set(false);
        this.error.set('');
        this.exito.set('Hoja de ruta anulada.');
        this.cargar();
      },
      error: (error: HttpErrorResponse) => this.error.set(mensajeDeError(error)),
    });
  }
}
