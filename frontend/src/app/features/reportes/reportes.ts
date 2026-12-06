import { DatePipe, DecimalPipe, formatDate } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { exportarExcel } from '../../core/archivos/exportar-excel';
import { mensajeDeError } from '../../core/http/mensaje-error';
import { duracion } from '../../core/plazo';
import { ESTADOS_PASO } from '../bandeja/bandeja.models';
import { ESTADOS } from '../hojas/hojas.models';
import {
  FilaHistorial,
  Incumplimiento,
  OpcionesReportes,
  ReportesService,
  Resumen,
} from './reportes.service';

type Pestana = 'resumen' | 'incumplimientos' | 'historial';

const hoy = () => formatDate(new Date(), 'yyyy-MM-dd', 'en-US');
const inicioDeMes = () => formatDate(new Date(), 'yyyy-MM-01', 'en-US');
const fechaHora = (v: string | null) => (v ? formatDate(v, 'dd/MM/yyyy HH:mm', 'en-US') : '');

@Component({
  selector: 'app-reportes',
  imports: [ReactiveFormsModule, RouterLink, DatePipe, DecimalPipe],
  templateUrl: './reportes.html',
  styleUrl: './reportes.css',
})
export class Reportes {
  private readonly servicio = inject(ReportesService);
  private readonly fb = inject(NonNullableFormBuilder);

  protected readonly estados = ESTADOS;
  protected readonly estadosPaso = ESTADOS_PASO;
  protected readonly duracion = duracion;
  protected readonly pestana = signal<Pestana>('resumen');
  protected readonly opciones = signal<OpcionesReportes | null>(null);
  protected readonly error = signal('');
  protected readonly cargando = signal(false);
  protected readonly generadoEl = signal(new Date());

  protected readonly filtros = this.fb.group({ desde: inicioDeMes(), hasta: hoy(), idUnidad: 0 });
  protected readonly filtrosHistorial = this.fb.group({ texto: '', accion: '' });

  protected readonly resumen = signal<Resumen | null>(null);
  protected readonly incumplimientos = signal<Incumplimiento[] | null>(null);
  protected readonly historial = signal<{ total: number; pagina: number; porPagina: number; filas: FilaHistorial[] } | null>(null);

  protected readonly totalHojas = computed(
    () => this.resumen()?.estados.reduce((s, e) => s + e.cantidad, 0) ?? 0,
  );
  protected readonly maxTipo = computed(() =>
    Math.max(1, ...(this.resumen()?.tipos.map((t) => t.cantidad) ?? [1])),
  );
  protected readonly paginasHistorial = computed(() => {
    const h = this.historial();
    return h ? Math.max(1, Math.ceil(h.total / h.porPagina)) : 1;
  });
  protected readonly nombreUnidad = computed(() => {
    const id = this.filtros.controls.idUnidad.value;
    return this.opciones()?.unidades.find((u) => u.id === id)?.nombre ?? 'Todas las unidades';
  });

  constructor() {
    this.servicio.opciones().subscribe({
      next: (o) => {
        this.opciones.set(o);
        this.generar();
      },
      error: (e: HttpErrorResponse) => this.error.set(mensajeDeError(e)),
    });
  }

  protected cambiar(p: Pestana): void {
    this.pestana.set(p);
    this.generar();
  }

  protected generar(pagina = 1): void {
    const { desde, hasta, idUnidad } = this.filtros.getRawValue();
    const fallo = (e: HttpErrorResponse) => {
      this.cargando.set(false);
      this.error.set(mensajeDeError(e));
    };
    this.error.set('');
    this.cargando.set(true);
    this.generadoEl.set(new Date());
    switch (this.pestana()) {
      case 'resumen':
        this.servicio.resumen(desde, hasta, idUnidad).subscribe({
          next: (r) => {
            this.cargando.set(false);
            this.resumen.set(r);
          },
          error: fallo,
        });
        break;
      case 'incumplimientos':
        this.servicio.incumplimientos(desde, hasta, idUnidad).subscribe({
          next: (r) => {
            this.cargando.set(false);
            this.incumplimientos.set(r.filas);
          },
          error: fallo,
        });
        break;
      case 'historial': {
        const { texto, accion } = this.filtrosHistorial.getRawValue();
        this.servicio.historial(desde, hasta, texto, accion, pagina).subscribe({
          next: (r) => {
            this.cargando.set(false);
            this.historial.set(r);
          },
          error: fallo,
        });
        break;
      }
    }
  }

  // Resume el detalle guardado en la auditoría en una línea legible
  protected detalle(f: FilaHistorial): string {
    if (!f.detalle) {
      return '';
    }
    return Object.entries(f.detalle)
      .filter(([clave]) => !clave.startsWith('id') && clave !== 'ruta_archivo')
      .slice(0, 6)
      .map(([clave, valor]) => {
        const v = valor as { antes?: unknown; despues?: unknown } | null;
        const texto =
          v && typeof v === 'object' && 'despues' in v
            ? `${String(v.antes ?? '—')} → ${String(v.despues ?? '—')}`
            : String(valor ?? '—');
        return `${clave.replace(/_/g, ' ')}: ${texto.slice(0, 60)}`;
      })
      .join(' · ');
  }

  protected imprimir(): void {
    window.print();
  }

  protected exportar(): void {
    const { desde, hasta } = this.filtros.getRawValue();
    const sufijo = `${desde}_a_${hasta}`;
    if (this.pestana() === 'resumen' && this.resumen()) {
      exportarExcel(
        `resumen_por_unidad_${sufijo}`,
        ['Unidad', 'Recibidas', 'Aceptadas', 'Rechazadas', 'Pendientes', 'Días promedio para aceptar', 'Días promedio para atender', 'Con atraso', '% a tiempo'],
        this.resumen()!.porUnidad.map((u) => [
          u.unidad, u.recibidas, u.aceptadas, u.rechazadas, u.pendientes,
          u.diasPromedioAceptar, u.diasPromedioAtender, u.conAtraso, u.porcentajeATiempo,
        ]),
      );
    } else if (this.pestana() === 'incumplimientos' && this.incumplimientos()) {
      exportarExcel(
        `incumplimientos_${sufijo}`,
        ['Código', 'Paso', 'De', 'Unidad origen', 'Para', 'Unidad destino', 'Derivada', 'Límite para aceptar', 'Aceptada', 'Atraso para aceptar', 'Límite para atender', 'Cerrada', 'Atraso para atender', 'Estado'],
        this.incumplimientos()!.map((i) => [
          i.nroTramite, i.nroPaso, i.de, i.unidadOrigen, i.para, i.unidadDestino,
          fechaHora(i.fechaEnvio), fechaHora(i.limiteAceptacion), fechaHora(i.fechaRespuesta),
          i.atrasoAceptacion > 0 ? duracion(i.atrasoAceptacion) : '',
          fechaHora(i.limiteAtencion), fechaHora(i.fechaCierre),
          i.atrasoAtencion > 0 ? duracion(i.atrasoAtencion) : '',
          ESTADOS_PASO[i.estado] ?? i.estado,
        ]),
      );
    } else if (this.pestana() === 'historial' && this.historial()) {
      exportarExcel(
        `historial_${sufijo}_pagina_${this.historial()!.pagina}`,
        ['Fecha y hora', 'Persona', 'Usuario', 'Cargo', 'Unidad', 'Acción', 'Hoja de ruta', 'Detalle'],
        this.historial()!.filas.map((f) => [
          fechaHora(f.fecha), f.persona, f.usuario, f.cargo, f.unidad, f.accion, f.nroTramite, this.detalle(f),
        ]),
      );
    }
  }
}
