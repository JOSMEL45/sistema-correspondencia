import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { mensajeDeError } from '../../../core/http/mensaje-error';
import { REGLA_CONTRASENA, contrasenaValida } from '../../../core/validacion/contrasena';
import { FichaUsuario, PaginaUsuarios, nombreRol } from '../usuarios.models';
import { UsuariosService } from '../usuarios.service';

@Component({
  selector: 'app-lista-usuarios',
  imports: [ReactiveFormsModule, RouterLink, DatePipe],
  templateUrl: './lista-usuarios.html',
  styleUrl: './lista-usuarios.css',
})
export class ListaUsuarios {
  private readonly servicio = inject(UsuariosService);
  private readonly fb = inject(NonNullableFormBuilder);
  protected readonly yo = inject(AuthService).usuario;
  protected readonly nombreRol = nombreRol;

  protected readonly datos = signal<PaginaUsuarios | null>(null);
  protected readonly error = signal('');
  protected readonly exito = signal(this.servicio.aviso());
  protected readonly restableciendo = signal<FichaUsuario | null>(null);

  protected readonly busqueda = this.fb.group({ texto: '' });
  protected readonly clave = this.fb.group({ contrasena: '', repetir: '' });
  private textoBuscado = '';

  protected readonly titulo = computed(() =>
    this.yo()?.rol === 'Jefe de unidad' ? 'Mis técnicos' : 'Usuarios',
  );
  protected readonly paginas = computed(() => {
    const datos = this.datos();
    return datos ? Math.max(1, Math.ceil(datos.total / datos.porPagina)) : 1;
  });

  constructor() {
    this.servicio.aviso.set('');
    this.cargar(1);
  }

  protected buscar(): void {
    this.textoBuscado = this.busqueda.getRawValue().texto.trim();
    this.cargar(1);
  }

  protected cargar(pagina: number): void {
    this.servicio.listar(this.textoBuscado, pagina).subscribe({
      next: (datos) => this.datos.set(datos),
      error: (error: HttpErrorResponse) => this.fallo(error),
    });
  }

  protected cambiarEstado(usuario: FichaUsuario): void {
    const accion = usuario.activo ? 'deshabilitar' : 'habilitar';
    if (!confirm(`¿Desea ${accion} a ${usuario.nombres} ${usuario.apellidos}?`)) {
      return;
    }
    this.limpiar();
    this.servicio.cambiarEstado(usuario.id, !usuario.activo).subscribe({
      next: () => {
        this.exito.set('Estado actualizado.');
        this.cargar(this.datos()?.pagina ?? 1);
      },
      error: (error: HttpErrorResponse) => this.fallo(error),
    });
  }

  protected abrirRestablecer(usuario: FichaUsuario): void {
    this.limpiar();
    this.clave.reset();
    this.restableciendo.set(usuario);
  }

  protected guardarClave(): void {
    const usuario = this.restableciendo();
    const { contrasena, repetir } = this.clave.getRawValue();
    if (!usuario) {
      return;
    }
    if (!contrasenaValida(contrasena)) {
      this.error.set(REGLA_CONTRASENA);
    } else if (contrasena !== repetir) {
      this.error.set('Las contraseñas no coinciden.');
    } else {
      this.limpiar();
      this.servicio.restablecer(usuario.id, contrasena).subscribe({
        next: () => {
          this.restableciendo.set(null);
          this.exito.set(`Contraseña restablecida. ${usuario.nombreUsuario} deberá cambiarla al ingresar.`);
        },
        error: (error: HttpErrorResponse) => this.fallo(error),
      });
    }
  }

  private limpiar(): void {
    this.error.set('');
    this.exito.set('');
  }

  private fallo(error: HttpErrorResponse): void {
    this.error.set(mensajeDeError(error));
  }
}
