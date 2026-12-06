import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthService } from '../../../core/auth/auth.service';
import { mensajeDeError } from '../../../core/http/mensaje-error';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule],
  templateUrl: './login.html',
  styleUrl: './login.css',
})
export class Login {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly formulario = inject(NonNullableFormBuilder).group({
    usuario: ['', Validators.required],
    contrasena: ['', Validators.required],
  });
  protected readonly verContrasena = signal(false);
  protected readonly enviando = signal(false);
  protected readonly error = signal('');
  protected readonly aviso = this.auth.aviso;

  protected ingresar(): void {
    if (this.enviando()) {
      return;
    }
    if (this.formulario.invalid) {
      this.error.set('Escriba su usuario y su contraseña.');
      return;
    }
    const { usuario, contrasena } = this.formulario.getRawValue();
    this.enviando.set(true);
    this.error.set('');
    this.auth.aviso.set('');

    this.auth
      .iniciarSesion(usuario, contrasena)
      .pipe(finalize(() => this.enviando.set(false)))
      .subscribe({
        next: () => void this.router.navigateByUrl('/'),
        error: (error: HttpErrorResponse) => this.error.set(mensajeDeError(error)),
      });
  }
}
