// Gráfico de anillo: hojas de ruta por tipo de trámite
import { DecimalPipe } from '@angular/common';
import { Component, computed, input } from '@angular/core';

const COLORES = ['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)', 'var(--chart-4)', 'var(--chart-5)', 'var(--muted-foreground)'];
const RADIO = 42;
const VUELTA = 2 * Math.PI * RADIO;

@Component({
  selector: 'app-grafico-tipos',
  imports: [DecimalPipe],
  template: `
    <div class="relative mx-auto aspect-square w-full max-w-52">
      <svg viewBox="0 0 100 100" class="size-full -rotate-90" role="img" [attr.aria-label]="resumen()">
        <circle cx="50" cy="50" [attr.r]="radio" fill="none" stroke="var(--muted)" stroke-width="12" />
        @for (s of segmentos(); track s.tipo) {
          <circle
            cx="50"
            cy="50"
            [attr.r]="radio"
            fill="none"
            [attr.stroke]="s.color"
            stroke-width="12"
            [attr.stroke-dasharray]="s.largo + ' ' + vuelta"
            [attr.stroke-dashoffset]="-s.desde"
          />
        }
      </svg>
      <div class="absolute inset-0 grid place-content-center text-center">
        <strong class="text-3xl font-semibold tabular-nums">{{ total() }}</strong>
        <span class="text-muted-foreground text-xs">{{ total() === 1 ? 'hoja de ruta' : 'hojas de ruta' }}</span>
      </div>
    </div>

    <table class="mt-5 w-full text-sm">
      <thead>
        <tr class="text-muted-foreground border-b text-xs">
          <th class="py-2 text-start font-medium">Tipo</th>
          <th class="py-2 text-end font-medium">Cantidad</th>
          <th class="py-2 ps-6 text-end font-medium">%</th>
        </tr>
      </thead>
      <tbody>
        @for (s of segmentos(); track s.tipo) {
          <tr class="border-b last:border-0">
            <td class="py-2">
              <span class="flex items-center gap-2">
                <span class="size-2.5 shrink-0 rounded-full" [style.background]="s.color"></span>
                {{ s.tipo }}
              </span>
            </td>
            <td class="py-2 text-end tabular-nums">{{ s.total }}</td>
            <td class="py-2 ps-6 text-end tabular-nums">{{ s.porcentaje | number: '1.0-1' }}%</td>
          </tr>
        } @empty {
          <tr>
            <td colspan="3" class="text-muted-foreground py-4 text-center">Sin hojas de ruta este año.</td>
          </tr>
        }
      </tbody>
    </table>
  `,
})
export class GraficoTipos {
  readonly datos = input.required<{ tipo: string; total: number }[]>();

  protected readonly radio = RADIO;
  protected readonly vuelta = VUELTA;
  protected readonly total = computed(() => this.datos().reduce((s, d) => s + d.total, 0));

  // Los 5 tipos con más hojas y el resto junto en "Otros"
  protected readonly segmentos = computed(() => {
    const total = this.total();
    const lista = [...this.datos()];
    const principales = lista.slice(0, 5);
    const resto = lista.slice(5).reduce((s, d) => s + d.total, 0);
    if (resto > 0) {
      principales.push({ tipo: 'Otros', total: resto });
    }
    let desde = 0;
    return principales.map((d, i) => {
      const largo = total ? (d.total / total) * VUELTA : 0;
      const segmento = {
        ...d,
        color: COLORES[i],
        porcentaje: total ? (d.total / total) * 100 : 0,
        largo,
        desde,
      };
      desde += largo;
      return segmento;
    });
  });

  protected readonly resumen = computed(() =>
    this.segmentos()
      .map((s) => `${s.tipo}: ${s.total}`)
      .join(', '),
  );
}
