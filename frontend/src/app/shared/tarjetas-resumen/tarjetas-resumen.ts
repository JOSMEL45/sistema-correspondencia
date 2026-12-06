// Fila de tarjetas con un número grande, su ícono y su color (Inicio, Bandeja y Hojas de ruta)
import { NgTemplateOutlet } from '@angular/common';
import { Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideArchive,
  lucideCircleCheck,
  lucideCirclePause,
  lucideClock,
  lucideFilePlus,
  lucideFolderOpen,
  lucideInbox,
  lucideLoader,
  lucideSend,
  lucideTriangleAlert,
} from '@ng-icons/lucide';
import { HlmCardImports } from '@spartan-ng/helm/card';

export type Tono = 'primario' | 'turquesa' | 'azul' | 'ambar' | 'rojo' | 'verde';

export interface TarjetaResumen {
  clave: string;
  titulo: string;
  valor: number;
  icono: string;
  tono: Tono;
  detalle: string;
  enlace?: string;
  parametros?: Record<string, string>;
}

const TONOS: Record<Tono, { icono: string; activa: string }> = {
  primario: { icono: 'bg-primary/10 text-primary', activa: 'ring-primary' },
  turquesa: { icono: 'bg-[#0a9396]/12 text-[#0a9396] dark:text-[#5fd3d5]', activa: 'ring-[#0a9396]' },
  azul: { icono: 'bg-info/12 text-info', activa: 'ring-info' },
  ambar: { icono: 'bg-warning/15 text-[#9a5b00] dark:text-warning', activa: 'ring-warning' },
  rojo: { icono: 'bg-destructive/10 text-destructive', activa: 'ring-destructive' },
  verde: { icono: 'bg-success/12 text-success', activa: 'ring-success' },
};

@Component({
  selector: 'app-tarjetas-resumen',
  imports: [RouterLink, NgTemplateOutlet, NgIcon, HlmCardImports],
  providers: [
    provideIcons({
      lucideInbox,
      lucideFolderOpen,
      lucideSend,
      lucideTriangleAlert,
      lucideClock,
      lucideCircleCheck,
      lucideArchive,
      lucideFilePlus,
      lucideCirclePause,
      lucideLoader,
    }),
  ],
  template: `
    <div class="grid grid-cols-[repeat(auto-fit,minmax(12.5rem,1fr))] gap-4">
      @for (t of tarjetas(); track t.clave) {
        @if (t.enlace) {
          <a
            [routerLink]="t.enlace"
            [queryParams]="t.parametros ?? {}"
            class="group/tarjeta focus-visible:ring-ring/50 rounded-xl no-underline outline-none focus-visible:ring-3"
          >
            <ng-container *ngTemplateOutlet="tarjeta; context: { $implicit: t }" />
          </a>
        } @else {
          <button
            type="button"
            class="group/tarjeta focus-visible:ring-ring/50 rounded-xl text-start outline-none focus-visible:ring-3"
            [attr.aria-pressed]="activa() === t.clave"
            (click)="elegir.emit(t.clave)"
          >
            <ng-container *ngTemplateOutlet="tarjeta; context: { $implicit: t }" />
          </button>
        }
      }
    </div>

    <ng-template #tarjeta let-t>
      <section
        hlmCard
        class="h-full gap-3 py-4 transition-shadow group-hover/tarjeta:shadow-md"
        [class]="activa() === t.clave ? 'ring-2 ' + tonoDe(t).activa : ''"
      >
        <div hlmCardHeader class="px-4">
          <h2 hlmCardTitle class="text-muted-foreground text-sm font-medium">{{ t.titulo }}</h2>
        </div>
        <div hlmCardContent class="flex items-center gap-4 px-4">
          <span class="flex size-11 shrink-0 items-center justify-center rounded-xl" [class]="tonoDe(t).icono">
            <ng-icon [name]="t.icono" class="text-xl" />
          </span>
          <div class="bg-border h-9 w-px"></div>
          <strong class="text-3xl font-semibold tabular-nums">{{ t.valor }}</strong>
        </div>
        <div hlmCardFooter class="text-muted-foreground px-4 text-xs">{{ t.detalle }}</div>
      </section>
    </ng-template>
  `,
})
export class TarjetasResumen {
  readonly tarjetas = input.required<TarjetaResumen[]>();
  readonly activa = input<string | null>(null);
  readonly elegir = output<string>();
  protected tonoDe(tarjeta: TarjetaResumen) {
    return TONOS[tarjeta.tono];
  }
}
