import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthService } from '../../../core/auth/auth.service';
import { mensajeDeError } from '../../../core/http/mensaje-error';
import { REGLA_CONTRASENA, contrasenaValida } from '../../../core/validacion/contrasena';

@Component({
  selector: 'app-cambiar-contrasena',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './cambiar-contrasena.html',
  styleUrl: './cambiar-contrasena.css',
})
export class CambiarContrasena {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  protected readonly usuario = this.auth.usuario;
  protected readonly regla = REGLA_CONTRASENA;
  protected readonly enviando = signal(false);
  protected readonly error = signal('');

  protected readonly formulario = inject(NonNullableFormBuilder).group({
    actual: ['', Validators.required],
    nueva: ['', Validators.required],
    repetir: ['', Validators.required],
  });

  protected guardar(): void {
    const { actual, nueva, repetir } = this.formulario.getRawValue();
    if (this.enviando()) {
      return;
    }
    if (this.formulario.invalid) {
      this.error.set('Complete los tres campos.');
    } else if (!contrasenaValida(nueva)) {
      this.error.set(REGLA_CONTRASENA);
    } else if (nueva !== repetir) {
      this.error.set('Las contraseñas nuevas no coinciden.');
    } else {
      this.error.set('');
      this.enviando.set(true);
      this.auth
        .cambiarContrasena(actual, nueva)
        .pipe(finalize(() => this.enviando.set(false)))
        .subscribe({
          next: () => void this.router.navigateByUrl('/'),
          error: (error: HttpErrorResponse) => this.error.set(mensajeDeError(error)),
        });
    }
  }

  protected salir(): void {
    this.auth.cerrarSesion();
  }
}
