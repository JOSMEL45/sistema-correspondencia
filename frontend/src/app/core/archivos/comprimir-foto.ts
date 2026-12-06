// Reduce la foto de la hoja de ruta para que pese menos de 2 MB
const DOS_MB = 2 * 1024 * 1024;
const LADO_MAXIMO = 1600;

export async function comprimirFoto(archivo: File): Promise<Blob> {
  const imagen = await createImageBitmap(archivo);
  const escala = Math.min(1, LADO_MAXIMO / Math.max(imagen.width, imagen.height));
  const lienzo = document.createElement('canvas');
  lienzo.width = Math.round(imagen.width * escala);
  lienzo.height = Math.round(imagen.height * escala);
  lienzo.getContext('2d')?.drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
  imagen.close();

  for (const calidad of [0.8, 0.65, 0.5, 0.35]) {
    const foto = await new Promise<Blob | null>((listo) =>
      lienzo.toBlob(listo, 'image/jpeg', calidad),
    );
    if (foto && foto.size <= DOS_MB) {
      return foto;
    }
  }
  throw new Error('La foto es demasiado grande. Tome otra con menos resolución.');
}
