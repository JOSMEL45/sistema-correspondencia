// Cuenta regresiva hasta la fecha límite: días, horas, minutos y segundos.
// Si ya venció, cuenta el tiempo de atraso en rojo.
import { Component, DestroyRef, computed, inject, input } from '@angular/core';
import { Semaforo } from '../../core/plazo';
import { RelojService } from './reloj.service';

const TONOS: Record<Semaforo, { caja: string; texto: string }> = {
  verde: { caja: 'bg-success/12 text-success', texto: 'text-success' },
  amarillo: { caja: 'bg-warning/20 text-[#8a5a00] dark:text-warning', texto: 'text-[#8a5a00] dark:text-warning' },
  rojo: { caja: 'bg-destructive/12 text-destructive', texto: 'text-destructive' },
};

@Component({
  selector: 'app-reloj-plazo',
  host: { class: 'block' },
  template: `
    @if (tiempo(); as t) {
      @if (compacto()) {
        <span class="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-semibold tabular-nums" [class]="tono().caja">
          {{ t.vencido ? '-' : '' }}{{ t.dias }}d {{ t.horas }}:{{ t.minutos }}:{{ t.segundos }}
        </span>
      } @else {
        <span class="mb-1 block text-[0.7rem] font-medium" [class]="tono().texto">
          {{ t.vencido ? 'Vencida hace' : 'Vence en' }}
        </span>
        <span class="flex gap-1" role="timer" [attr.aria-label]="t.lectura">
          @for (c of t.cajas; track c.nombre) {
            <span class="flex min-w-11 flex-col items-center rounded-md px-1.5 py-1 leading-none" [class]="tono().caja">
              <strong class="text-base font-bold tabular-nums">{{ c.valor }}</strong>
              <span class="mt-0.5 text-[0.55rem] font-semibold tracking-wide opacity-80">{{ c.nombre }}</span>
            </span>
          }
        </span>
      }
    }
  `,
})
export class RelojPlazo {
  readonly limite = input.required<string | null>();
  readonly semaforo = input<Semaforo>('verde');
  readonly compacto = input(false);

  private readonly reloj = inject(RelojService);

  constructor() {
    inject(DestroyRef).onDestroy(this.reloj.usar());
  }

  protected readonly tono = computed(() => TONOS[this.vencido() ? 'rojo' : this.semaforo()]);

  private readonly diferencia = computed(() => {
    const limite = this.limite();
    return limite ? Math.floor((Date.parse(limite) - this.reloj.ahora()) / 1000) : null;
  });

  private readonly vencido = computed(() => (this.diferencia() ?? 0) < 0);

  protected readonly tiempo = computed(() => {
    const diferencia = this.diferencia();
    if (diferencia === null) {
      return null;
    }
    const total = Math.abs(diferencia);
    const dias = Math.floor(total / 86400);
    const horas = Math.floor((total % 86400) / 3600);
    const minutos = Math.floor((total % 3600) / 60);
    const segundos = total % 60;
    const dos = (n: number) => String(n).padStart(2, '0');
    return {
      vencido: diferencia < 0,
      dias: dos(dias),
      horas: dos(horas),
      minutos: dos(minutos),
      segundos: dos(segundos),
      cajas: [
        { nombre: 'DÍAS', valor: dos(dias) },
        { nombre: 'HRS', valor: dos(horas) },
        { nombre: 'MIN', valor: dos(minutos) },
        { nombre: 'SEG', valor: dos(segundos) },
      ],
      lectura: `${diferencia < 0 ? 'Vencida hace' : 'Vence en'} ${dias} días, ${horas} horas y ${minutos} minutos`,
    };
  });
}
