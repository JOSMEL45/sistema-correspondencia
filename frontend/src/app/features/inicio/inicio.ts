// Pantalla de inicio: resumen en tarjetas y lista de pendientes
import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideArchive,
  lucideArrowRight,
  lucideCircleCheck,
  lucideClock,
  lucideFolderOpen,
  lucideInbox,
  lucideSend,
  lucideTriangleAlert,
} from '@ng-icons/lucide';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmCardImports } from '@spartan-ng/helm/card';
import { HlmEmptyImports } from '@spartan-ng/helm/empty';
import { AuthService } from '../../core/auth/auth.service';
import { duracion } from '../../core/plazo';
import { AlertasService, ItemAlerta } from '../alertas/alertas.service';
import { HojasDialogoService } from '../hojas/nueva/hojas-dialogo.service';
import { TarjetaResumen, TarjetasResumen } from '../../shared/tarjetas-resumen/tarjetas-resumen';
import { EstadisticasInicio, EstadisticasService } from './estadisticas.service';
import { GraficoTipos } from './grafico-tipos';
import { MapaActividad } from './mapa-actividad';

type Contador = TarjetaResumen;

@Component({
  selector: 'app-inicio',
  imports: [
    RouterLink,
    DatePipe,
    NgIcon,
    HlmCardImports,
    HlmButtonImports,
    HlmBadgeImports,
    HlmEmptyImports,
    MapaActividad,
    GraficoTipos,
    TarjetasResumen,
  ],
  providers: [
    provideIcons({
      lucideInbox,
      lucideFolderOpen,
      lucideTriangleAlert,
      lucideClock,
      lucideCircleCheck,
      lucideArchive,
      lucideSend,
      lucideArrowRight,
    }),
  ],
  templateUrl: './inicio.html',
})
export class Inicio {
  protected readonly usuario = inject(AuthService).usuario;
  protected readonly alertas = inject(AlertasService);
  protected readonly hoy = new Date();
  private readonly estadisticasServicio = inject(EstadisticasService);
  private readonly nuevaHoja = inject(HojasDialogoService);
  protected readonly anio = signal(new Date().getFullYear());
  protected readonly estadisticas = signal<EstadisticasInicio | null>(null);

  constructor() {
    this.cargarEstadisticas();
  }

  protected cambiarAnio(valor: string): void {
    this.anio.set(Number(valor));
    this.cargarEstadisticas();
  }

  private cargarEstadisticas(): void {
    this.estadisticasServicio.inicio(this.anio()).subscribe({
      next: (datos) => this.estadisticas.set(datos),
      error: () => this.estadisticas.set(null),
    });
  }

  protected registrarHoja(): void {
    this.nuevaHoja.abrir();
  }
  protected readonly formatoFecha = "EEEE d 'de' MMMM 'de' y";

  protected readonly saludo = computed(() => {
    const hora = this.hoy.getHours();
    return hora < 12 ? 'Buenos días' : hora < 19 ? 'Buenas tardes' : 'Buenas noches';
  });

  protected readonly contadores = computed<Contador[]>(() => {
    const r = this.alertas.datos()?.resumen;
    const u = this.usuario();
    if (!r || !u) {
      return [];
    }
    const lista: Contador[] = [];
    if (u.rol !== 'Administrador') {
      lista.push(
        {
          clave: 'por_aceptar',
          titulo: 'Por aceptar',
          valor: r.porAceptar,
          icono: 'lucideInbox',
          tono: 'primario',
          enlace: '/bandeja',
          parametros: { pestana: 'entrada' },
          detalle: 'Le enviaron y aún no las recibe',
        },
        {
          clave: 'en_mi_poder',
          titulo: 'En mi poder',
          valor: r.porAtender,
          icono: 'lucideFolderOpen',
          tono: 'turquesa',
          enlace: '/bandeja',
          parametros: { pestana: 'recepcion' },
          detalle: 'Aceptadas, por atender o derivar',
        },
      );
    }
    lista.push(
      {
        clave: 'vencidas',
          titulo: 'Vencidas',
        valor: r.vencidas + r.enviadasVencidas + r.equipoVencidas,
        icono: 'lucideTriangleAlert',
        tono: 'rojo',
        enlace: '/alertas',
        detalle: 'Pasaron su fecha límite',
      },
      {
        clave: 'por_vencer',
          titulo: 'Por vencer',
        valor: r.porVencer,
        icono: 'lucideClock',
        tono: 'ambar',
        enlace: '/alertas',
        detalle: 'Les queda poco tiempo',
      },
    );
    if (u.rol === 'Despacho') {
      lista.push({
        clave: 'por_verificar',
          titulo: 'Por verificar',
        valor: r.porVerificar,
        icono: 'lucideCircleCheck',
        tono: 'verde',
        enlace: '/bandeja',
        parametros: { pestana: 'entrada' },
        detalle: 'Concluidas, antes de ir a Archivo',
      });
    }
    if (u.rol === 'Tecnico' && u.esArchivo) {
      lista.push({
        clave: 'por_archivar',
          titulo: 'Por archivar',
        valor: r.porArchivar,
        icono: 'lucideArchive',
        tono: 'verde',
        enlace: '/conclusiones',
        parametros: { pestana: 'por_archivar' },
        detalle: 'Llegaron a Archivo',
      });
    }
    return lista;
  });

  // Las más urgentes primero: vencidas, luego las que vencen antes
  protected readonly pendientes = computed(() => {
    const items = [...(this.alertas.datos()?.items ?? [])];
    return items
      .sort((a, b) => b.segundosAtraso - a.segundosAtraso || a.segundosRestantes - b.segundosRestantes)
      .slice(0, 6);
  });

  protected tiempo(item: ItemAlerta): string {
    return item.situacion === 'vencida'
      ? `Vencida hace ${duracion(item.segundosAtraso)}`
      : `Quedan ${duracion(item.segundosRestantes)}`;
  }

}
