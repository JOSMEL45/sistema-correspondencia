// Mapa de actividad del año: un cuadro por día, más oscuro cuantas más acciones
import { Component, computed, input } from '@angular/core';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';

interface Celda {
  fecha: string;
  total: number;
  nivel: number;
  fuera: boolean;
  texto: string;
}

const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
const DIAS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const NIVELES = ['bg-muted', 'bg-primary/25', 'bg-primary/45', 'bg-primary/70', 'bg-primary'];

function clave(fecha: Date): string {
  const m = String(fecha.getMonth() + 1).padStart(2, '0');
  const d = String(fecha.getDate()).padStart(2, '0');
  return `${fecha.getFullYear()}-${m}-${d}`;
}

@Component({
  selector: 'app-mapa-actividad',
  imports: [HlmTooltipImports],
  template: `
    <div class="overflow-x-auto pb-2">
      <div class="inline-grid grid-flow-col grid-rows-[auto_repeat(7,0.8rem)] gap-[3px] text-[0.65rem]">
        <span></span>
        @for (d of dias; track d; let i = $index) {
          <span class="text-muted-foreground pe-1.5 leading-[0.8rem]">{{ i % 2 === 1 ? d : '' }}</span>
        }
        @for (semana of semanas(); track $index) {
          <span class="text-muted-foreground h-4 w-[0.8rem] overflow-visible whitespace-nowrap">{{ semana.mes }}</span>
          @for (c of semana.dias; track c.fecha) {
            @if (c.fuera) {
              <span class="size-[0.8rem]"></span>
            } @else {
              <span class="size-[0.8rem] rounded-[3px]" [class]="niveles[c.nivel]" [hlmTooltip]="c.texto"></span>
            }
          }
        }
      </div>
    </div>
    <div class="text-muted-foreground mt-2 flex items-center justify-end gap-1 text-xs">
      Menos
      @for (n of niveles; track n) {
        <span class="size-[0.8rem] rounded-[3px]" [class]="n"></span>
      }
      Más
    </div>
  `,
})
export class MapaActividad {
  readonly anio = input.required<number>();
  readonly datos = input.required<{ dia: string; total: number }[]>();

  protected readonly dias = DIAS;
  protected readonly niveles = NIVELES;

  protected readonly semanas = computed(() => {
    const anio = this.anio();
    const porDia = new Map(this.datos().map((d) => [d.dia, d.total]));
    const maximo = Math.max(1, ...porDia.values());

    // Empieza el domingo anterior (o igual) al 1 de enero
    const inicio = new Date(anio, 0, 1);
    inicio.setDate(inicio.getDate() - inicio.getDay());
    const fin = new Date(anio, 11, 31);

    const semanas: { mes: string; dias: Celda[] }[] = [];
    const cursor = new Date(inicio);
    let mesAnterior = -1;
    while (cursor <= fin) {
      const dias: Celda[] = [];
      let mes = '';
      for (let i = 0; i < 7; i++) {
        const fecha = clave(cursor);
        const fuera = cursor.getFullYear() !== anio;
        const total = porDia.get(fecha) ?? 0;
        if (!fuera && cursor.getDate() <= 7 && cursor.getMonth() !== mesAnterior) {
          mes = MESES[cursor.getMonth()];
          mesAnterior = cursor.getMonth();
        }
        dias.push({
          fecha,
          total,
          fuera,
          nivel: total === 0 ? 0 : Math.min(4, Math.ceil((total / maximo) * 4)),
          texto: `${total} ${total === 1 ? 'acción' : 'acciones'} el ${cursor.getDate()} de ${MESES[cursor.getMonth()].toLowerCase()}`,
        });
        cursor.setDate(cursor.getDate() + 1);
      }
      semanas.push({ mes, dias });
    }
    return semanas;
  });
}
