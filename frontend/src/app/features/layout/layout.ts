// Marco común de las pantallas internas: menú lateral (spartan/ui Sidebar) y barra superior
import { Component, DestroyRef, ElementRef, computed, inject, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideArchive,
  lucideBell,
  lucideChartColumn,
  lucideChevronsUpDown,
  lucideCircleCheck,
  lucideClock,
  lucideFileText,
  lucideHouse,
  lucideInbox,
  lucideKeyRound,
  lucideLogOut,
  lucideMoon,
  lucideSearch,
  lucideSend,
  lucideSun,
  lucideUsers,
} from '@ng-icons/lucide';
import { HlmAvatarImports } from '@spartan-ng/helm/avatar';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDropdownMenuImports } from '@spartan-ng/helm/dropdown-menu';
import { HlmKbdImports } from '@spartan-ng/helm/kbd';
import { HlmSeparatorImports } from '@spartan-ng/helm/separator';
import { HlmSidebarImports } from '@spartan-ng/helm/sidebar';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { Usuario } from '../../core/auth/auth.models';
import { AuthService } from '../../core/auth/auth.service';
import { TemaService } from '../../core/tema.service';
import { AlertasService } from '../alertas/alertas.service';

interface Opcion {
  nombre: string;
  ruta: string;
  icono: string;
  grupo: 'general' | 'gestion';
  ver: (u: Usuario) => boolean;
}

const rol = (...roles: string[]) => (u: Usuario) => roles.includes(u.rol);
const esArchivista = (u: Usuario) => u.rol === 'Tecnico' && u.esArchivo;

const MENU: Opcion[] = [
  { nombre: 'Inicio', ruta: '/', icono: 'lucideHouse', grupo: 'general', ver: () => true },
  { nombre: 'Bandeja', ruta: '/bandeja', icono: 'lucideInbox', grupo: 'general', ver: rol('Despacho', 'Jefe de unidad', 'Tecnico') },
  { nombre: 'Hojas de ruta', ruta: '/hojas', icono: 'lucideFileText', grupo: 'general', ver: rol('Despacho', 'Administrador') },
  { nombre: 'Búsqueda', ruta: '/buscar', icono: 'lucideSearch', grupo: 'general', ver: () => true },
  { nombre: 'Pendientes', ruta: '/alertas', icono: 'lucideBell', grupo: 'general', ver: () => true },
  { nombre: 'Concluidos', ruta: '/conclusiones', icono: 'lucideCircleCheck', grupo: 'gestion', ver: rol('Jefe de unidad') },
  { nombre: 'Archivo', ruta: '/conclusiones', icono: 'lucideArchive', grupo: 'gestion', ver: esArchivista },
  { nombre: 'Reportes', ruta: '/reportes', icono: 'lucideChartColumn', grupo: 'gestion', ver: rol('Administrador', 'Despacho', 'Jefe de unidad') },
  { nombre: 'Usuarios', ruta: '/usuarios', icono: 'lucideUsers', grupo: 'gestion', ver: rol('Administrador') },
  { nombre: 'Mis técnicos', ruta: '/usuarios', icono: 'lucideUsers', grupo: 'gestion', ver: rol('Jefe de unidad') },
];

@Component({
  selector: 'app-layout',
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    NgIcon,
    HlmSidebarImports,
    HlmButtonImports,
    HlmDropdownMenuImports,
    HlmAvatarImports,
    HlmKbdImports,
    HlmSeparatorImports,
    HlmTooltipImports,
  ],
  providers: [
    provideIcons({
      lucideHouse,
      lucideInbox,
      lucideFileText,
      lucideSearch,
      lucideBell,
      lucideCircleCheck,
      lucideArchive,
      lucideChartColumn,
      lucideUsers,
      lucideSun,
      lucideMoon,
      lucideKeyRound,
      lucideLogOut,
      lucideChevronsUpDown,
      lucideClock,
      lucideSend,
    }),
  ],
  host: { '(window:keydown)': 'atajo($event)' },
  templateUrl: './layout.html',
})
export class Layout {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  protected readonly usuario = this.auth.usuario;
  protected readonly alertas = inject(AlertasService);
  protected readonly tema = inject(TemaService);
  // Íconos de la barra superior: llevan directo a cada pestaña de la Bandeja
  protected readonly atajosBandeja = [
    { pestana: 'entrada', nombre: 'Por aceptar', icono: 'lucideInbox' },
    { pestana: 'recepcion', nombre: 'En mi poder', icono: 'lucideClock' },
    { pestana: 'enviados', nombre: 'Enviadas sin aceptar', icono: 'lucideSend' },
  ];
  private readonly buscador = viewChild<ElementRef<HTMLInputElement>>('codigo');

  // Cada persona ve solo las opciones que le corresponden
  private readonly menu = computed(() => {
    const u = this.usuario();
    return u ? MENU.filter((opcion) => opcion.ver(u)) : [];
  });
  protected readonly general = computed(() => this.menu().filter((o) => o.grupo === 'general'));
  protected readonly gestion = computed(() => this.menu().filter((o) => o.grupo === 'gestion'));

  protected readonly iniciales = computed(() => {
    const u = this.usuario();
    return u ? `${u.nombres.charAt(0)}${u.apellidos.charAt(0)}`.toUpperCase() : '';
  });

  // Número junto a cada opción del menú
  protected cuenta(ruta: string): number {
    const r = this.alertas.datos()?.resumen;
    if (!r) {
      return 0;
    }
    if (ruta === '/bandeja') {
      return r.porAceptar + r.porAtender + r.porVerificar;
    }
    if (ruta === '/conclusiones') {
      return r.porArchivar;
    }
    return ruta === '/alertas' ? this.alertas.total() : 0;
  }

  constructor() {
    // Las alertas se actualizan al cambiar de pantalla y cada 2 minutos
    this.alertas.refrescar();
    this.router.events
      .pipe(
        filter((e) => e instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.alertas.refrescar());
    const reloj = setInterval(() => this.alertas.refrescar(), 120_000);
    inject(DestroyRef).onDestroy(() => clearInterval(reloj));
  }

  // Ctrl + K lleva al buscador
  protected atajo(evento: KeyboardEvent): void {
    if ((evento.ctrlKey || evento.metaKey) && evento.key.toLowerCase() === 'k') {
      evento.preventDefault();
      this.buscador()?.nativeElement.focus();
    }
  }

  // Búsqueda rápida por código desde cualquier pantalla
  protected buscar(evento: Event, campo: HTMLInputElement): void {
    evento.preventDefault();
    const limpio = campo.value.trim();
    campo.value = '';
    campo.blur();
    void this.router.navigate(['/buscar'], { queryParams: limpio ? { codigo: limpio } : {} });
  }

  protected irA(ruta: string): void {
    void this.router.navigateByUrl(ruta);
  }

  protected salir(): void {
    this.alertas.limpiar();
    this.auth.cerrarSesion();
  }
}
