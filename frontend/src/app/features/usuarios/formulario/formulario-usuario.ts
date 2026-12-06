import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Observable, finalize, forkJoin, of } from 'rxjs';
import { mensajeDeError } from '../../../core/http/mensaje-error';
import { REGLA_CONTRASENA, contrasenaValida } from '../../../core/validacion/contrasena';
import { DatosPersona, FichaUsuario, RolOpcion, nombreRol } from '../usuarios.models';
import { UsuariosService } from '../usuarios.service';

@Component({
  selector: 'app-formulario-usuario',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './formulario-usuario.html',
})
export class FormularioUsuario {
  private readonly servicio = inject(UsuariosService);
  private readonly router = inject(Router);
  private readonly id = inject(ActivatedRoute).snapshot.paramMap.get('id');

  protected readonly editando = this.id !== null;
  protected readonly nombreRol = nombreRol;
  protected readonly regla = REGLA_CONTRASENA;
  protected readonly expedidos = ['LP', 'OR', 'PT', 'CB', 'CH', 'TJ', 'SC', 'BE', 'PD'];
  protected readonly cargando = signal(true);
  protected readonly enviando = signal(false);
  protected readonly error = signal('');
  private readonly roles = signal<RolOpcion[]>([]);

  protected readonly formulario = inject(NonNullableFormBuilder).group({
    rol: ['', Validators.required],
    idUnidad: [0, Validators.min(1)],
    cargo: ['', Validators.required],
    nombres: ['', [Validators.required, Validators.minLength(2)]],
    apellidos: ['', [Validators.required, Validators.minLength(2)]],
    ci: ['', [Validators.required, Validators.pattern(/^[0-9]{4,10}(-[0-9A-Za-z]{1,3})?$/)]],
    ciExpedido: ['LP', Validators.required],
    celular: ['', Validators.pattern(/^[0-9]{7,8}$/)],
    correo: ['', Validators.email],
    sexo: ['', Validators.required],
    usuario: ['', [Validators.required, Validators.pattern(/^[A-Za-z0-9._-]{3,30}$/)]],
    contrasena: ['', Validators.required],
    repetir: ['', Validators.required],
  });

  private readonly rol = toSignal(this.formulario.controls.rol.valueChanges, { initialValue: '' });
  private readonly idUnidad = toSignal(this.formulario.controls.idUnidad.valueChanges, {
    initialValue: 0,
  });

  protected readonly nombresDeRoles = computed(() => this.roles().map((r) => r.nombre));
  protected readonly unidades = computed(
    () => this.roles().find((r) => r.nombre === this.rol())?.unidades ?? [],
  );
  protected readonly cargos = computed(
    () => this.unidades().find((u) => u.id === this.idUnidad())?.cargos ?? [],
  );

  constructor() {
    // Al cambiar de rol cambian las unidades disponibles
    this.formulario.controls.rol.valueChanges.pipe(takeUntilDestroyed()).subscribe((rol) => {
      const unidades = this.roles().find((r) => r.nombre === rol)?.unidades ?? [];
      this.formulario.controls.idUnidad.setValue(unidades.length === 1 ? unidades[0].id : 0);
    });

    const usuario: Observable<FichaUsuario | null> = this.id
      ? this.servicio.obtener(this.id)
      : of(null);

    forkJoin({ opciones: this.servicio.opciones(), usuario })
      .pipe(takeUntilDestroyed())
      .subscribe({
        next: ({ opciones, usuario }) => {
          this.roles.set(opciones.roles);
          if (usuario) {
            this.rellenar(usuario);
          } else if (opciones.roles.length === 1) {
            this.formulario.controls.rol.setValue(opciones.roles[0].nombre);
          }
          this.cargando.set(false);
        },
        error: (error: HttpErrorResponse) => this.error.set(mensajeDeError(error)),
      });
  }

  private rellenar(u: FichaUsuario): void {
    const campos = this.formulario.controls;
    campos.rol.setValue(u.rol);
    this.formulario.patchValue({
      idUnidad: u.idUnidad,
      cargo: u.cargo,
      nombres: u.nombres,
      apellidos: u.apellidos,
      ci: u.ci,
      ciExpedido: u.ciExpedido,
      celular: u.celular ?? '',
      correo: u.correo ?? '',
      sexo: u.sexo ?? '',
      usuario: u.nombreUsuario,
    });
    campos.rol.disable({ emitEvent: false });
    campos.usuario.disable();
    campos.contrasena.disable();
    campos.repetir.disable();
    if (u.rol !== 'Tecnico') {
      campos.idUnidad.disable({ emitEvent: false });
    }
  }

  protected guardar(): void {
    if (this.enviando()) {
      return;
    }
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      this.error.set('Revise los campos marcados en rojo.');
      return;
    }
    const v = this.formulario.getRawValue();
    if (!this.editando && !contrasenaValida(v.contrasena)) {
      this.error.set(REGLA_CONTRASENA);
      return;
    }
    if (!this.editando && v.contrasena !== v.repetir) {
      this.error.set('Las contraseñas no coinciden.');
      return;
    }

    const persona: DatosPersona = {
      nombres: v.nombres,
      apellidos: v.apellidos,
      cargo: v.cargo,
      idUnidad: v.idUnidad,
      ci: v.ci,
      ciExpedido: v.ciExpedido,
      celular: v.celular,
      correo: v.correo,
      sexo: v.sexo,
    };
    const peticion = this.id
      ? this.servicio.modificar(this.id, persona)
      : this.servicio.crear({ ...persona, rol: v.rol, usuario: v.usuario, contrasena: v.contrasena });

    this.error.set('');
    this.enviando.set(true);
    peticion.pipe(finalize(() => this.enviando.set(false))).subscribe({
      next: () => {
        this.servicio.aviso.set(this.id ? 'Cambios guardados.' : 'Usuario registrado.');
        void this.router.navigateByUrl('/usuarios');
      },
      error: (error: HttpErrorResponse) => this.error.set(mensajeDeError(error)),
    });
  }
}
