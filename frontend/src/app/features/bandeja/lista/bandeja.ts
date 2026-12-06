import { DatePipe, NgTemplateOutlet } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideArchive,
  lucideArrowUpDown,
  lucideCalendar,
  lucideCheck,
  lucideLayoutGrid,
  lucideList,
  lucideMessageSquareText,
  lucideSearch,
  lucideShieldCheck,
  lucideTable,
  lucideBuilding2,
  lucideCheckCheck,
  lucideCircleAlert,
  lucideClock,
  lucideFolderOpen,
  lucideInbox,
  lucidePhone,
  lucideReply,
  lucideSend,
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
import { Plazo, Semaforo, plazo } from '../../../core/plazo';
import { DialogosService } from '../../../shared/dialogos/dialogos.service';
import { RelojPlazo } from '../../../shared/reloj/reloj-plazo';
import { TarjetaResumen, TarjetasResumen } from '../../../shared/tarjetas-resumen/tarjetas-resumen';
import { AlertasService } from '../../alertas/alertas.service';
import { FilaConclusion } from '../../conclusiones/conclusiones.models';
import { ConclusionesService } from '../../conclusiones/conclusiones.service';
import { CATEGORIAS } from '../../hojas/hojas.models';
import { FilaBandeja, PESTANAS_BANDEJA, PestanaBandeja, RespuestaBandeja } from '../bandeja.models';
import { BandejaService } from '../bandeja.service';

type Vista = 'lista' | 'tarjetas' | 'tabla';
type Orden = 'urgente' | 'reciente' | 'antigua' | 'codigo';

const ORDENES: { clave: Orden; nombre: string }[] = [
  { clave: 'urgente', nombre: 'Vence primero' },
  { clave: 'reciente', nombre: 'Más reciente' },
  { clave: 'antigua', nombre: 'Más antigua' },
  { clave: 'codigo', nombre: 'Por código' },
];

const CLAVE_VISTA = 'sadm6.bandeja.vista';

function vistaGuardada(): Vista {
  try {
    const guardada = localStorage.getItem(CLAVE_VISTA);
    return guardada === 'tarjetas' || guardada === 'tabla' ? guardada : 'lista';
  } catch {
    return 'lista';
  }
}

@Component({
  selector: 'app-bandeja',
  imports: [
    RouterLink,
    DatePipe,
    NgTemplateOutlet,
    NgIcon,
    RelojPlazo,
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
      lucideInbox,
      lucideFolderOpen,
      lucideSend,
      lucideCheck,
      lucideCheckCheck,
      lucideUndo2,
      lucideReply,
      lucideClock,
      lucideCircleAlert,
      lucideArchive,
      lucidePhone,
      lucideSearch,
      lucideArrowUpDown,
      lucideList,
      lucideLayoutGrid,
      lucideTable,
      lucideShieldCheck,
      lucideCalendar,
      lucideMessageSquareText,
      lucideBuilding2,
    }),
  ],
  templateUrl: './bandeja.html',
})
export class Bandeja {
  private readonly servicio = inject(BandejaService);
  private readonly router = inject(Router);
  private readonly conclusiones = inject(ConclusionesService);
  private readonly avisos = inject(AvisosService);
  private readonly dialogos = inject(DialogosService);
  private readonly usuario = inject(AuthService).usuario;

  protected readonly puedeConcluir = computed(() =>
    ['Jefe de unidad', 'Despacho'].includes(this.usuario()?.rol ?? ''),
  );
  protected readonly esDespacho = computed(() => this.usuario()?.rol === 'Despacho');
  protected readonly porArchivar = signal(0);
  // Despacho verifica las hojas que los jefes concluyeron
  protected readonly porVerificar = signal<FilaConclusion[]>([]);

  protected readonly pestanas = PESTANAS_BANDEJA;
  protected readonly categorias = CATEGORIAS;
  protected readonly pestana = signal<PestanaBandeja>('entrada');
  protected readonly datos = signal<RespuestaBandeja | null>(null);
  protected readonly cargando = signal(true);
  protected readonly seleccion = signal<Set<number>>(new Set());
  protected readonly abierto = signal<number | null>(null);
  protected readonly enviando = signal(false);

  private readonly alertas = inject(AlertasService);

  // Tarjetas de arriba: las tres primeras cambian de pestaña
  protected readonly resumen = computed<TarjetaResumen[]>(() => {
    const r = this.alertas.datos()?.resumen;
    return [
      { clave: 'entrada', titulo: 'Por aceptar', valor: this.cuenta('entrada'), icono: 'lucideInbox', tono: 'primario', detalle: 'Le enviaron y aún no las recibe' },
      { clave: 'recepcion', titulo: 'En mi poder', valor: this.cuenta('recepcion'), icono: 'lucideFolderOpen', tono: 'turquesa', detalle: 'Por atender, derivar o concluir' },
      { clave: 'enviados', titulo: 'Enviadas sin aceptar', valor: this.cuenta('enviados'), icono: 'lucideSend', tono: 'azul', detalle: 'Aún no las aceptan' },
      { clave: 'vencidas', titulo: 'Vencidas', valor: r ? r.vencidas + r.enviadasVencidas : 0, icono: 'lucideTriangleAlert', tono: 'rojo', detalle: 'Pasaron su fecha límite', enlace: '/alertas' },
      { clave: 'por_vencer', titulo: 'Por vencer', valor: r?.porVencer ?? 0, icono: 'lucideClock', tono: 'ambar', detalle: 'Les queda poco tiempo', enlace: '/alertas' },
    ];
  });

  protected elegirTarjeta(clave: string): void {
    if (PESTANAS_BANDEJA.some((p) => p.clave === clave)) {
      this.cambiarPestana(clave as PestanaBandeja);
    }
  }

  // Buscar, ordenar y elegir cómo se ve la lista (lista, tarjetas o tabla)
  protected readonly texto = signal('');
  protected readonly orden = signal<Orden>('urgente');
  protected readonly ordenes = ORDENES;
  protected readonly vistas: { clave: Vista; icono: string; nombre: string }[] = [
    { clave: 'lista', icono: 'lucideList', nombre: 'Lista' },
    { clave: 'tarjetas', icono: 'lucideLayoutGrid', nombre: 'Tarjetas' },
    { clave: 'tabla', icono: 'lucideTable', nombre: 'Tabla' },
  ];
  protected readonly vista = signal<Vista>(vistaGuardada());

  protected cambiarVista(vista: Vista): void {
    this.vista.set(vista);
    try {
      localStorage.setItem(CLAVE_VISTA, vista);
    } catch {
      // Si no se puede guardar, la vista dura hasta cerrar la página
    }
  }

  protected readonly nombreOrden = computed(() => ORDENES.find((o) => o.clave === this.orden())?.nombre ?? '');

  protected readonly filas = computed(() => {
    const buscado = this.texto().trim().toLowerCase();
    const lista = (this.datos()?.filas ?? []).filter((f) => {
      if (!buscado) {
        return true;
      }
      const persona = this.pestana() === 'enviados' ? f.destinatario : f.remitente;
      return [f.nroTramite, f.referencia, f.tipoTramite, f.proveido, persona?.nombre ?? '', persona?.unidad ?? '']
        .join(' ')
        .toLowerCase()
        .includes(buscado);
    });
    const fecha = (f: FilaBandeja) => Date.parse(f.fechaEnvio);
    const limite = (f: FilaBandeja) => (f.limite ? Date.parse(f.limite) : Number.MAX_SAFE_INTEGER);
    switch (this.orden()) {
      case 'reciente':
        return lista.sort((a, b) => fecha(b) - fecha(a));
      case 'antigua':
        return lista.sort((a, b) => fecha(a) - fecha(b));
      case 'codigo':
        return lista.sort((a, b) => a.nroTramite.localeCompare(b.nroTramite, 'es', { numeric: true }));
      default:
        return lista.sort((a, b) => limite(a) - limite(b));
    }
  });

  protected iniciales(nombre: string | undefined): string {
    const partes = (nombre ?? '').trim().split(/\s+/).filter(Boolean);
    return ((partes[0]?.charAt(0) ?? '') + (partes[1]?.charAt(0) ?? '')).toUpperCase();
  }

  // Colores de cada tarjeta según el plazo
  protected colorDe(f: FilaBandeja): Semaforo {
    return f.tipo === 'devuelta' ? 'rojo' : this.plazoDe(f).semaforo;
  }

  protected readonly tonos: Record<Semaforo, { panel: string; borde: string; barra: string; codigo: string }> = {
    verde: {
      panel: 'bg-success/8',
      borde: 'border-success/30',
      barra: 'bg-success',
      codigo: 'border-success/40 bg-success/10 text-success',
    },
    amarillo: {
      panel: 'bg-warning/10',
      borde: 'border-warning/40',
      barra: 'bg-warning',
      codigo: 'border-warning/50 bg-warning/15 text-[#8a5a00] dark:text-warning',
    },
    rojo: {
      panel: 'bg-destructive/8',
      borde: 'border-destructive/30',
      barra: 'bg-destructive',
      codigo: 'border-destructive/40 bg-destructive/10 text-destructive',
    },
  };

  protected readonly pestanaActual = computed(
    () => this.pestanas.find((p) => p.clave === this.pestana()) ?? this.pestanas[0],
  );

  // Reloj para que el contador avance sin recargar
  private cargadoEn = Date.now();
  private readonly ahora = signal(Date.now());

  protected readonly aceptables = computed(() => this.filas().filter((f) => f.tipo === 'derivada'));
  protected readonly todasMarcadas = computed(() => {
    const filas = this.aceptables();
    return filas.length > 0 && filas.every((f) => this.seleccion().has(f.id));
  });
  protected readonly algunasMarcadas = computed(() => this.seleccion().size > 0 && !this.todasMarcadas());

  constructor() {
    // Aviso que dejó otra pantalla (por ejemplo, después de derivar)
    const aviso = this.servicio.aviso();
    if (aviso) {
      this.avisos.ok(aviso);
      this.servicio.aviso.set('');
    }
    // El Archivista recibe aquí el aviso de las hojas concluidas que debe archivar
    if (this.usuario()?.rol === 'Tecnico' && this.usuario()?.esArchivo) {
      this.conclusiones.listar('por_archivar').subscribe({
        next: ({ conteos }) => this.porArchivar.set(conteos.por_archivar),
      });
    }
    const reloj = setInterval(() => this.ahora.set(Date.now()), 60_000);
    inject(DestroyRef).onDestroy(() => clearInterval(reloj));

    inject(ActivatedRoute)
      .queryParamMap.pipe(takeUntilDestroyed())
      .subscribe((parametros) => {
        const pedida = parametros.get('pestana') as PestanaBandeja;
        this.pestana.set(PESTANAS_BANDEJA.some((p) => p.clave === pedida) ? pedida : 'entrada');
        this.cargar();
      });
  }

  protected cuenta(clave: PestanaBandeja): number {
    return (this.datos()?.conteos?.[clave] ?? 0) + (clave === 'entrada' ? this.porVerificar().length : 0);
  }

  protected cambiarPestana(pestana: PestanaBandeja): void {
    void this.router.navigate([], { queryParams: { pestana } });
  }

  protected cargar(): void {
    this.seleccion.set(new Set());
    this.abierto.set(null);
    this.cargando.set(true);
    if (this.esDespacho()) {
      this.conclusiones.listar('por_verificar').subscribe({
        next: ({ filas }) => this.porVerificar.set(filas),
        error: (error: HttpErrorResponse) => this.avisos.error(mensajeDeError(error)),
      });
    }
    this.servicio.bandeja(this.pestana()).subscribe({
      next: (datos) => {
        this.cargadoEn = Date.now();
        this.ahora.set(this.cargadoEn);
        this.datos.set(datos);
        this.cargando.set(false);
      },
      error: (error: HttpErrorResponse) => {
        this.cargando.set(false);
        this.avisos.error(mensajeDeError(error));
      },
    });
  }

  protected plazoDe(fila: FilaBandeja): Plazo {
    const transcurridos = Math.floor((this.ahora() - this.cargadoEn) / 1000);
    return plazo(fila.segundosRestantes, fila.segundosAtraso, fila.plazoDias, transcurridos);
  }

  protected marcar(id: number): void {
    this.seleccion.update((actual) => {
      const nueva = new Set(actual);
      if (!nueva.delete(id)) {
        nueva.add(id);
      }
      return nueva;
    });
  }

  protected marcarTodas(): void {
    this.seleccion.set(this.todasMarcadas() ? new Set() : new Set(this.aceptables().map((f) => f.id)));
  }

  protected aceptarSeleccion(): void {
    this.aceptar(Array.from(this.seleccion()));
  }

  protected aceptar(ids: number[]): void {
    if (ids.length === 0 || this.enviando()) {
      return;
    }
    this.enviando.set(true);
    this.servicio.aceptar(ids).subscribe({
      next: ({ aceptadas, omitidas }) => {
        this.enviando.set(false);
        this.avisos.ok(
          `${aceptadas === 1 ? '1 hoja aceptada' : `${aceptadas} hojas aceptadas`}. Ahora están en “En mi poder”.` +
            (omitidas ? ` ${omitidas} ya no estaban pendientes.` : ''),
        );
        this.cargar();
      },
      error: (error: HttpErrorResponse) => this.fallo(error),
    });
  }

  protected rechazar(fila: FilaBandeja): void {
    this.conMotivo(
      this.dialogos.motivo({
        titulo: `Rechazar la hoja ${fila.nroTramite}`,
        explicacion: `La hoja vuelve a ${fila.remitente.nombre}, que verá el motivo en su bandeja.`,
        ejemplo: 'Por ejemplo: falta la firma del solicitante',
        boton: 'Rechazar hoja',
        icono: 'lucideUndo2',
        peligro: true,
      }),
      (motivo) => this.servicio.rechazar(fila.id, motivo),
      'Hoja rechazada. Volvió a quien la envió.',
    );
  }

  protected retractar(fila: FilaBandeja): void {
    this.conMotivo(
      this.dialogos.motivo({
        titulo: `Retractar la hoja ${fila.nroTramite}`,
        explicacion: `La hoja deja de estar en la bandeja de ${fila.destinatario?.nombre ?? 'su destinatario'} y vuelve a usted.`,
        ejemplo: 'Por ejemplo: se envió a la unidad equivocada',
        boton: 'Retractar',
        icono: 'lucideReply',
      }),
      (motivo) => this.servicio.retractar(fila.id, motivo),
      'Derivación retractada. La hoja volvió a usted.',
    );
  }

  protected concluir(fila: FilaBandeja): void {
    const despacho = this.esDespacho();
    this.conMotivo(
      this.dialogos.motivo({
        titulo: `Concluir la hoja ${fila.nroTramite}`,
        explicacion: despacho
          ? 'El trámite termina y la hoja pasa directo a Archivo.'
          : 'El trámite termina. La hoja pasa a Despacho para su verificación; entregue allí el documento físico.',
        etiqueta: 'Motivo de conclusión',
        ejemplo: 'Por ejemplo: se entregó la respuesta al solicitante',
        boton: 'Concluir',
        icono: 'lucideCircleCheck',
      }),
      (motivo) => this.conclusiones.concluir(fila.idHoja, motivo),
      despacho
        ? 'Hoja concluida y enviada a Archivo. Entregue el documento físico al Archivista.'
        : 'Hoja concluida. Entregue el documento físico a Despacho para su verificación.',
    );
  }

  protected enviarArchivo(fila: FilaConclusion): void {
    this.dialogos
      .confirmar({
        titulo: `Enviar a Archivo la hoja ${fila.nroTramite}`,
        mensaje: 'Confirme que revisó el documento físico. Luego entréguelo al Archivista.',
        boton: 'Enviar a Archivo',
        icono: 'lucideArchive',
      })
      .pipe(
        filter(Boolean),
        switchMap(() => this.conclusiones.enviarArchivo(fila.idHoja)),
      )
      .subscribe({
        next: () => {
          this.avisos.ok(`Hoja ${fila.nroTramite} enviada a Archivo. Entregue el documento físico al Archivista.`);
          this.cargar();
        },
        error: (error: HttpErrorResponse) => this.fallo(error),
      });
  }

  protected desconcluir(fila: FilaConclusion): void {
    this.conMotivo(
      this.dialogos.motivo({
        titulo: `Desconcluir la hoja ${fila.nroTramite}`,
        explicacion: 'La hoja vuelve a Hojas de ruta, pestaña En proceso, para que la derive y se complete lo que falta.',
        etiqueta: 'Qué falta o por qué no se envía a Archivo',
        boton: 'Desconcluir',
        icono: 'lucideRotateCcw',
      }),
      (motivo) => this.conclusiones.desconcluirEnDespacho(fila.idHoja, motivo),
      `Hoja ${fila.nroTramite} desconcluida. Derívela desde Hojas de ruta, pestaña En proceso.`,
    );
  }

  // Abre la ventana, y si se escribió un motivo, hace la petición
  private conMotivo(
    ventana: Observable<string | null>,
    peticion: (motivo: string) => Observable<unknown>,
    exito: string,
  ): void {
    ventana
      .pipe(
        filter((motivo): motivo is string => motivo !== null),
        switchMap((motivo) => {
          this.enviando.set(true);
          return peticion(motivo);
        }),
      )
      .subscribe({
        next: () => {
          this.enviando.set(false);
          this.avisos.ok(exito);
          this.cargar();
        },
        error: (error: HttpErrorResponse) => this.fallo(error),
      });
  }

  private fallo(error: HttpErrorResponse): void {
    this.enviando.set(false);
    this.avisos.error(mensajeDeError(error));
  }
}
