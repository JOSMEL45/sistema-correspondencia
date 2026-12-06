import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Observable, finalize } from 'rxjs';
import { comprimirFoto } from '../../../core/archivos/comprimir-foto';
import { AuthService } from '../../../core/auth/auth.service';
import { mensajeDeError } from '../../../core/http/mensaje-error';
import { ConclusionesService } from '../../conclusiones/conclusiones.service';
import { tamanoLegible } from '../../hojas/hojas.models';
import { Destinatario, OpcionesDerivacion } from '../bandeja.models';
import { BandejaService } from '../bandeja.service';

const DOS_MB = 2 * 1024 * 1024;
const MAX_ARCHIVOS = 10;

@Component({
  selector: 'app-derivar',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './derivar.html',
  styleUrl: './derivar.css',
})
export class Derivar {
  private readonly servicio = inject(BandejaService);
  private readonly router = inject(Router);
  private readonly conclusiones = inject(ConclusionesService);
  private readonly ruta = inject(ActivatedRoute).snapshot;
  private readonly idHoja = Number(this.ruta.paramMap.get('idHoja'));
  // La misma pantalla sirve para desconcluir (Archivista): se remite a Despacho con motivo
  protected readonly desconcluir = this.ruta.data['modo'] === 'desconcluir';
  protected readonly usuario = inject(AuthService).usuario;

  protected readonly opciones = signal<OpcionesDerivacion | null>(null);
  protected readonly foto = signal<Blob | null>(null);
  protected readonly vistaFoto = signal('');
  protected readonly preparandoFoto = signal(false);
  protected readonly pdfs = signal<File[]>([]);
  protected readonly enviando = signal(false);
  protected readonly error = signal('');
  protected readonly tamano = tamanoLegible;

  protected readonly formulario = inject(NonNullableFormBuilder).group({
    tipo: ['interna'],
    idDestino: [''],
    destinoExterno: [''],
    idProveido: [0],
    proveido: ['', [Validators.required, Validators.minLength(3)]],
    observacion: [''],
    fojas: [0, [Validators.required, Validators.min(0)]],
    nroCarpeta: [''],
    plazoDias: [1, [Validators.required, Validators.min(1), Validators.max(365)]],
    motivo: [''],
  });

  protected readonly tipo = toSignal(this.formulario.controls.tipo.valueChanges, {
    initialValue: 'interna',
  });

  // Destinatarios agrupados: Mis técnicos, Otras unidades, Despacho…
  protected readonly grupos = computed(() => {
    const grupos = new Map<string, Destinatario[]>();
    for (const d of this.opciones()?.destinatarios ?? []) {
      grupos.set(d.grupo, [...(grupos.get(d.grupo) ?? []), d]);
    }
    return Array.from(grupos, ([nombre, personas]) => ({ nombre, personas }));
  });

  constructor() {
    const opciones: Observable<OpcionesDerivacion> = this.desconcluir
      ? this.conclusiones.opcionesDesconclusion(this.idHoja)
      : this.servicio.opciones(this.idHoja);
    opciones
      .pipe(takeUntilDestroyed())
      .subscribe({
        next: (opciones) => this.opciones.set(opciones),
        error: (error: HttpErrorResponse) => this.error.set(mensajeDeError(error)),
      });

    // Al elegir un proveído se copia su texto, que luego se puede editar
    this.formulario.controls.idProveido.valueChanges.pipe(takeUntilDestroyed()).subscribe((id) => {
      const elegido = this.opciones()?.proveidos.find((p) => p.id === id);
      if (elegido) {
        this.formulario.controls.proveido.setValue(elegido.texto);
      }
    });

    inject(DestroyRef).onDestroy(() => URL.revokeObjectURL(this.vistaFoto()));
  }

  protected async elegirFoto(evento: Event): Promise<void> {
    const entrada = evento.target as HTMLInputElement;
    const archivo = entrada.files?.[0];
    entrada.value = '';
    if (!archivo) {
      return;
    }
    if (!/^image\/(jpeg|png)$/.test(archivo.type)) {
      this.error.set('La foto debe ser JPG o PNG.');
      return;
    }
    this.error.set('');
    this.preparandoFoto.set(true);
    try {
      const reducida = await comprimirFoto(archivo);
      URL.revokeObjectURL(this.vistaFoto());
      this.foto.set(reducida);
      this.vistaFoto.set(URL.createObjectURL(reducida));
    } catch (fallo) {
      this.error.set(fallo instanceof Error ? fallo.message : 'No se pudo leer la foto.');
    } finally {
      this.preparandoFoto.set(false);
    }
  }

  protected elegirPdfs(evento: Event): void {
    const entrada = evento.target as HTMLInputElement;
    const elegidos = Array.from(entrada.files ?? []);
    entrada.value = '';
    const noPdf = elegidos.find((a) => !a.name.toLowerCase().endsWith('.pdf'));
    const pesado = elegidos.find((a) => a.size > DOS_MB);
    if (noPdf) {
      this.error.set(`"${noPdf.name}" no es un PDF.`);
    } else if (pesado) {
      this.error.set(`"${pesado.name}" pesa más de 2 MB.`);
    } else if (this.pdfs().length + elegidos.length > MAX_ARCHIVOS) {
      this.error.set(`Puede adjuntar hasta ${MAX_ARCHIVOS} archivos.`);
    } else {
      this.error.set('');
      this.pdfs.update((lista) => [...lista, ...elegidos]);
    }
  }

  protected quitarPdf(indice: number): void {
    this.pdfs.update((lista) => lista.filter((_, i) => i !== indice));
  }

  protected guardar(): void {
    const v = this.formulario.getRawValue();
    const foto = this.foto();
    if (this.enviando()) {
      return;
    }
    if (this.desconcluir && v.motivo.trim().length < 5) {
      this.error.set('Escriba el motivo de la desconclusión (mínimo 5 caracteres).');
      return;
    }
    if (v.tipo === 'interna' && !v.idDestino) {
      this.error.set('Seleccione a quién deriva la hoja.');
      return;
    }
    if (v.tipo === 'externa' && v.destinoExterno.trim().length < 3) {
      this.error.set('Escriba a qué instancia externa se envía.');
      return;
    }
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      this.error.set('Revise los campos marcados en rojo.');
      return;
    }
    if (!foto) {
      this.error.set('Adjunte la foto de la hoja de ruta física.');
      return;
    }

    const datos = new FormData();
    datos.append('idHoja', String(this.idHoja));
    for (const [campo, valor] of Object.entries(v)) {
      datos.append(campo, String(valor));
    }
    datos.append('foto', foto, 'foto.jpg');
    for (const archivo of this.pdfs()) {
      datos.append('documentos', archivo, archivo.name);
    }

    this.error.set('');
    this.enviando.set(true);
    if (this.desconcluir) {
      this.conclusiones
        .desconcluir(datos)
        .pipe(finalize(() => this.enviando.set(false)))
        .subscribe({
          next: () => {
            this.conclusiones.aviso.set('Hoja desconcluida y remitida a Despacho.');
            void this.router.navigate(['/conclusiones']);
          },
          error: (error: HttpErrorResponse) => this.error.set(mensajeDeError(error)),
        });
      return;
    }
    this.servicio
      .derivar(datos)
      .pipe(finalize(() => this.enviando.set(false)))
      .subscribe({
        next: () => {
          const externa = v.tipo === 'externa';
          this.servicio.aviso.set(
            externa ? 'Hoja enviada a la instancia externa. Quedó En pausa.' : 'Hoja derivada correctamente.',
          );
          if (this.usuario()?.rol === 'Despacho') {
            void this.router.navigate(['/hojas'], {
              queryParams: { pestana: externa ? 'en_pausa' : 'en_proceso' },
            });
          } else {
            void this.router.navigate(['/bandeja'], { queryParams: { pestana: 'enviados' } });
          }
        },
        error: (error: HttpErrorResponse) => this.error.set(mensajeDeError(error)),
      });
  }
}
