// Hojas de ruta (Despacho y Administrador): pestañas por estado, búsqueda, orden y tres vistas
import { DatePipe, NgTemplateOutlet } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideArrowUpDown,
  lucideBuilding2,
  lucidePhone,
  lucideArrowRight,
  lucideCalendar,
  lucideChevronLeft,
  lucideChevronRight,
  lucideCircleCheck,
  lucideCirclePause,
  lucideEye,
  lucideFilePlus,
  lucideLayoutGrid,
  lucideList,
  lucideLoader,
  lucideMapPin,
  lucidePaperclip,
  lucidePlus,
  lucideRotateCcw,
  lucideSearch,
  lucideSend,
  lucideTable,
  lucideUndo2,
} from '@ng-icons/lucide';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDropdownMenuImports } from '@spartan-ng/helm/dropdown-menu';
import { HlmEmptyImports } from '@spartan-ng/helm/empty';
import { HlmHoverCardImports } from '@spartan-ng/helm/hover-card';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { Observable, filter, switchMap } from 'rxjs';
import { AuthService } from '../../../core/auth/auth.service';
import { AvisosService } from '../../../core/avisos/avisos.service';
import { mensajeDeError } from '../../../core/http/mensaje-error';
import { DialogosService } from '../../../shared/dialogos/dialogos.service';
import { TarjetaResumen, TarjetasResumen, Tono } from '../../../shared/tarjetas-resumen/tarjetas-resumen';
import { BandejaService } from '../../bandeja/bandeja.service';
import { ConclusionesService } from '../../conclusiones/conclusiones.service';
import { CATEGORIAS, ESTADOS, FilaHoja, OrdenHojas, PESTANAS, PaginaHojas, Pestana } from '../hojas.models';
import { HojasService } from '../hojas.service';
import { HojasDialogoService } from '../nueva/hojas-dialogo.service';

type Vista = 'lista' | 'tarjetas' | 'tabla';

const ORDENES: { clave: OrdenHojas; nombre: string }[] = [
  { clave: 'reciente', nombre: 'Más reciente' },
  { clave: 'antigua', nombre: 'Más antigua' },
  { clave: 'codigo', nombre: 'Por código' },
  { clave: 'urgente', nombre: 'Urgentes primero' },
];

const CLAVE_VISTA = 'sadm6.hojas.vista';

function vistaGuardada(): Vista {
  try {
    const guardada = localStorage.getItem(CLAVE_VISTA);
    return guardada === 'lista' || guardada === 'tarjetas' ? guardada : 'tabla';
  } catch {
    return 'tabla';
  }
}

// Color de cada hoja según su estado
const COLOR_ESTADO: Record<string, Tono> = {
  creada: 'primario',
  en_curso: 'turquesa',
  en_pausa: 'ambar',
  concluida: 'verde',
  archivada: 'verde',
  anulada: 'rojo',
};

const TONOS: Record<Tono, { panel: string; borde: string; barra: string; codigo: string; estado: string }> = {
  primario: {
    panel: 'bg-primary/6',
    borde: 'border-primary/25',
    barra: 'bg-primary',
    codigo: 'border-primary/40 bg-primary/10 text-primary',
    estado: 'border-primary/30 bg-primary/10 text-primary',
  },
  turquesa: {
    panel: 'bg-[#0a9396]/6',
    borde: 'border-[#0a9396]/25',
    barra: 'bg-[#0a9396]',
    codigo: 'border-[#0a9396]/40 bg-[#0a9396]/10 text-[#0a9396] dark:text-[#5fd3d5]',
    estado: 'border-[#0a9396]/30 bg-[#0a9396]/10 text-[#0a9396] dark:text-[#5fd3d5]',
  },
  azul: {
    panel: 'bg-info/6',
    borde: 'border-info/25',
    barra: 'bg-info',
    codigo: 'border-info/40 bg-info/10 text-info',
    estado: 'border-info/30 bg-info/10 text-info',
  },
  ambar: {
    panel: 'bg-warning/10',
    borde: 'border-warning/40',
    barra: 'bg-warning',
    codigo: 'border-warning/50 bg-warning/15 text-[#8a5a00] dark:text-warning',
    estado: 'border-warning/40 bg-warning/15 text-[#8a5a00] dark:text-warning',
  },
  verde: {
    panel: 'bg-success/8',
    borde: 'border-success/30',
    barra: 'bg-success',
    codigo: 'border-success/40 bg-success/10 text-success',
    estado: 'border-success/30 bg-success/10 text-success',
  },
  rojo: {
    panel: 'bg-destructive/8',
    borde: 'border-destructive/30',
    barra: 'bg-destructive',
    codigo: 'border-destructive/40 bg-destructive/10 text-destructive',
    estado: 'border-destructive/30 bg-destructive/10 text-destructive',
  },
};

@Component({
  selector: 'app-lista-hojas',
  imports: [
    RouterLink,
    DatePipe,
    NgTemplateOutlet,
    NgIcon,
    TarjetasResumen,
    HlmButtonImports,
    HlmBadgeImports,
    HlmEmptyImports,
    HlmTooltipImports,
    HlmDropdownMenuImports,
    HlmHoverCardImports,
  ],
  providers: [
    provideIcons({
      lucidePlus,
      lucideSearch,
      lucideArrowUpDown,
      lucideList,
      lucideLayoutGrid,
      lucideTable,
      lucideEye,
      lucideSend,
      lucideCircleCheck,
      lucideRotateCcw,
      lucideUndo2,
      lucideCalendar,
      lucideMapPin,
      lucidePaperclip,
      lucideChevronLeft,
      lucideChevronRight,
      lucideFilePlus,
      lucideLoader,
      lucideCirclePause,
      lucideBuilding2,
      lucidePhone,
      lucideArrowRight,
    }),
  ],
  templateUrl: './lista-hojas.html',
})
export class ListaHojas {
  private readonly servicio = inject(HojasService);
  private readonly router = inject(Router);
  private readonly usuario = inject(AuthService).usuario;
  private readonly avisos = inject(AvisosService);
  private readonly dialogos = inject(DialogosService);
  private readonly derivaciones = inject(BandejaService);
  private readonly conclusiones = inject(ConclusionesService);
  private readonly nuevaHoja = inject(HojasDialogoService);

  protected readonly esDespacho = computed(() => this.usuario()?.rol === 'Despacho');
  protected readonly pestanas = PESTANAS;
  protected readonly estados = ESTADOS;
  protected readonly categorias = CATEGORIAS;
  protected readonly ordenes = ORDENES;
  protected readonly pestana = signal<Pestana>('nuevas');
  protected readonly datos = signal<PaginaHojas | null>(null);
  protected readonly cargando = signal(true);
  protected readonly texto = signal('');
  protected readonly orden = signal<OrdenHojas>('reciente');
  protected readonly vista = signal<Vista>(vistaGuardada());
  protected readonly vistas: { clave: Vista; icono: string; nombre: string }[] = [
    { clave: 'lista', icono: 'lucideList', nombre: 'Lista' },
    { clave: 'tarjetas', icono: 'lucideLayoutGrid', nombre: 'Tarjetas' },
    { clave: 'tabla', icono: 'lucideTable', nombre: 'Tabla' },
  ];

  protected readonly pestanaActual = computed(
    () => PESTANAS.find((p) => p.clave === this.pestana()) ?? PESTANAS[0],
  );
  protected readonly nombreOrden = computed(() => ORDENES.find((o) => o.clave === this.orden())?.nombre ?? '');
  protected readonly paginas = computed(() => {
    const d = this.datos();
    return d ? Math.max(1, Math.ceil(d.total / d.porPagina)) : 1;
  });

  // Tarjetas de arriba: una por pestaña
  protected readonly resumen = computed<TarjetaResumen[]>(() => {
    const c = this.datos()?.conteos;
    return [
      { clave: 'nuevas', titulo: 'Nuevas', valor: c?.nuevas ?? 0, icono: 'lucideFilePlus', tono: 'primario', detalle: 'Registradas, sin derivar' },
      { clave: 'en_proceso', titulo: 'En proceso', valor: c?.en_proceso ?? 0, icono: 'lucideLoader', tono: 'turquesa', detalle: 'Circulando por las unidades' },
      { clave: 'en_pausa', titulo: 'En pausa', valor: c?.en_pausa ?? 0, icono: 'lucideCirclePause', tono: 'ambar', detalle: 'En una instancia externa' },
      { clave: 'concluidas', titulo: 'Concluidas', valor: c?.concluidas ?? 0, icono: 'lucideCircleCheck', tono: 'verde', detalle: 'Terminadas o en Archivo' },
    ];
  });

  constructor() {
    const aviso = this.derivaciones.aviso();
    if (aviso) {
      this.avisos.ok(aviso);
      this.derivaciones.aviso.set('');
    }
    // La pestaña se guarda en la dirección (?pestana=...) para volver a ella con "Atrás"
    inject(ActivatedRoute)
      .queryParamMap.pipe(takeUntilDestroyed())
      .subscribe((parametros) => {
        const pedida = parametros.get('pestana') as Pestana;
        this.pestana.set(PESTANAS.some((p) => p.clave === pedida) ? pedida : 'nuevas');
        this.cargar(1);
      });
  }

  protected crearHoja(): void {
    this.nuevaHoja.abrir();
  }

  protected cambiarPestana(pestana: string): void {
    if (PESTANAS.some((p) => p.clave === pestana)) {
      void this.router.navigate([], { queryParams: { pestana } });
    }
  }

  protected cambiarVista(vista: Vista): void {
    this.vista.set(vista);
    try {
      localStorage.setItem(CLAVE_VISTA, vista);
    } catch {
      // Si no se puede guardar, la vista dura hasta cerrar la página
    }
  }

  protected ordenar(orden: OrdenHojas): void {
    this.orden.set(orden);
    this.cargar(1);
  }

  protected buscar(evento: Event): void {
    evento.preventDefault();
    this.cargar(1);
  }

  protected cargar(pagina: number): void {
    this.cargando.set(true);
    this.servicio.listar(this.pestana(), this.texto().trim(), pagina, this.orden()).subscribe({
      next: (datos) => {
        this.datos.set(datos);
        this.cargando.set(false);
      },
      error: (error: HttpErrorResponse) => {
        this.cargando.set(false);
        this.avisos.error(mensajeDeError(error));
      },
    });
  }

  protected iniciales(nombre: string | undefined | null): string {
    const partes = (nombre ?? '').trim().split(/\s+/).filter(Boolean);
    return ((partes[0]?.charAt(0) ?? '') + (partes[1]?.charAt(0) ?? '')).toUpperCase();
  }

  // Dónde está la hoja: el área (unidad), no la persona
  protected area(h: FilaHoja): string {
    const destino = h.paso?.destino;
    if (destino) {
      return (h.paso?.estado === 'derivada' ? 'En camino a ' : '') + destino.unidad;
    }
    return h.paso?.externa || h.ubicacion || 'Despacho';
  }

  // Quién tiene la hoja ahora (para la ventanita de "dónde está")
  protected quienTiene(h: FilaHoja) {
    if (h.paso?.destino) {
      return { titulo: h.paso.estado === 'derivada' ? 'En camino a' : 'La tiene', persona: h.paso.destino };
    }
    // Sin paso activo y todavía en trámite: está en Despacho
    if (!h.paso && (h.estado === 'creada' || h.estado === 'en_curso')) {
      return { titulo: 'En Despacho', persona: h.creador };
    }
    return null;
  }

  protected tono(hoja: FilaHoja) {
    return TONOS[COLOR_ESTADO[hoja.estado] ?? 'primario'];
  }

  protected puedeDerivar(h: FilaHoja): boolean {
    return this.esDespacho() && (h.estado === 'creada' || (h.estado === 'en_curso' && !h.idDerivacionActiva));
  }

  protected puedeConcluir(h: FilaHoja): boolean {
    return this.esDespacho() && h.estado === 'en_curso' && !h.idDerivacionActiva;
  }

  protected puedeDesconcluir(h: FilaHoja): boolean {
    return this.esDespacho() && (h.estado === 'concluida' || h.estado === 'archivada');
  }

  protected puedeRegistrarRetorno(h: FilaHoja): boolean {
    return this.esDespacho() && h.estado === 'en_pausa' && !!h.idDerivacionActiva;
  }

  protected registrarRetorno(hoja: FilaHoja): void {
    const id = hoja.idDerivacionActiva;
    if (!id) {
      return;
    }
    this.conMotivo(
      this.dialogos.motivo({
        titulo: `Registrar retorno de la hoja ${hoja.nroTramite}`,
        explicacion: `La hoja volvió de ${hoja.ubicacion ?? 'la instancia externa'} y pasa a En proceso en Despacho.`,
        etiqueta: 'Observación (opcional)',
        boton: 'Confirmar retorno',
        icono: 'lucideUndo2',
        opcional: true,
      }),
      (observacion) => this.derivaciones.registrarRetorno(id, observacion.trim()),
      `La hoja ${hoja.nroTramite} volvió y está En proceso. Ya puede derivarla.`,
      'en_proceso',
    );
  }

  protected concluir(hoja: FilaHoja): void {
    this.conMotivo(
      this.dialogos.motivo({
        titulo: `Concluir la hoja ${hoja.nroTramite}`,
        explicacion: 'El trámite termina y la hoja pasa directo a Archivo.',
        etiqueta: 'Motivo de la conclusión',
        boton: 'Concluir',
        icono: 'lucideCircleCheck',
      }),
      (motivo) => this.conclusiones.concluir(hoja.id, motivo),
      `La hoja ${hoja.nroTramite} fue concluida y enviada a Archivo.`,
      'concluidas',
    );
  }

  protected desconcluir(hoja: FilaHoja): void {
    this.conMotivo(
      this.dialogos.motivo({
        titulo: `Desconcluir la hoja ${hoja.nroTramite}`,
        explicacion: `La hoja sale de la conclusión con el mismo número${hoja.estado === 'archivada' ? ' y del archivo' : ''}, y queda En proceso en Despacho para darle continuidad.`,
        etiqueta: 'Motivo de la desconclusión',
        boton: 'Desconcluir',
        icono: 'lucideRotateCcw',
      }),
      (motivo) => this.conclusiones.desconcluirEnDespacho(hoja.id, motivo),
      `La hoja ${hoja.nroTramite} fue desconcluida y está En proceso. Ya puede derivarla.`,
      'en_proceso',
    );
  }

  // Abre la ventana y, si se confirmó, hace la petición y va a la pestaña indicada
  private conMotivo(
    ventana: Observable<string | null>,
    peticion: (texto: string) => Observable<unknown>,
    exito: string,
    pestanaFinal: Pestana,
  ): void {
    ventana
      .pipe(
        filter((texto): texto is string => texto !== null),
        switchMap((texto) => peticion(texto)),
      )
      .subscribe({
        next: () => {
          this.avisos.ok(exito);
          if (this.pestana() === pestanaFinal) {
            this.cargar(1);
          } else {
            this.cambiarPestana(pestanaFinal);
          }
        },
        error: (error: HttpErrorResponse) => this.avisos.error(mensajeDeError(error)),
      });
  }
}
