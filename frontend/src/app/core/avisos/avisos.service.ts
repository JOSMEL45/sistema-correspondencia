// Avisos cortos (Sonner) que aparecen abajo a la derecha y se van solos
import { Injectable } from '@angular/core';
import { toast } from '@spartan-ng/brain/sonner';

@Injectable({ providedIn: 'root' })
export class AvisosService {
  ok(mensaje: string): void {
    toast.success(mensaje, { duration: 5000 });
  }

  error(mensaje: string): void {
    // Los errores duran más: hay que leerlos
    toast.error(mensaje, { duration: 10000 });
  }
}
