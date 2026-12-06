// Un solo reloj para toda la aplicación: avanza cada segundo mientras alguien lo usa
import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class RelojService {
  private readonly ahoraActual = signal(Date.now());
  readonly ahora = this.ahoraActual.asReadonly();
  private usuarios = 0;
  private temporizador: ReturnType<typeof setInterval> | null = null;

  usar(): () => void {
    this.usuarios++;
    if (!this.temporizador) {
      this.ahoraActual.set(Date.now());
      this.temporizador = setInterval(() => this.ahoraActual.set(Date.now()), 1000);
    }
    return () => {
      this.usuarios--;
      if (this.usuarios <= 0 && this.temporizador) {
        clearInterval(this.temporizador);
        this.temporizador = null;
      }
    };
  }
}
