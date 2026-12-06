// Modo día / noche: se recuerda en este navegador
import { Injectable, signal } from '@angular/core';

const CLAVE = 'sadm6.tema';

@Injectable({ providedIn: 'root' })
export class TemaService {
  readonly oscuro = signal(document.documentElement.classList.contains('dark'));

  alternar(): void {
    const oscuro = !this.oscuro();
    this.oscuro.set(oscuro);
    document.documentElement.classList.toggle('dark', oscuro);
    try {
      localStorage.setItem(CLAVE, oscuro ? 'oscuro' : 'dia');
    } catch {
      // Si el navegador no deja guardar, el modo dura hasta cerrar la página
    }
  }
}
