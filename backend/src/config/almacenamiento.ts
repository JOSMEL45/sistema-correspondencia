// Archivos en Supabase Storage (carpeta privada: solo el backend la usa)
import { clienteAdmin } from './supabase';

const CARPETA = 'documentos';
const DOS_MB = 2 * 1024 * 1024;
let carpetaLista: Promise<void> | null = null;

// Crea la carpeta privada la primera vez que se necesita
function asegurarCarpeta(): Promise<void> {
  carpetaLista ??= (async () => {
    const existente = await clienteAdmin.storage.getBucket(CARPETA);
    if (!existente.error) {
      return;
    }
    const nueva = await clienteAdmin.storage.createBucket(CARPETA, {
      public: false,
      fileSizeLimit: DOS_MB,
      allowedMimeTypes: ['application/pdf', 'image/jpeg', 'image/png'],
    });
    if (nueva.error && !/exist/i.test(nueva.error.message)) {
      throw nueva.error;
    }
  })().catch((error: unknown) => {
    carpetaLista = null;
    throw error;
  });
  return carpetaLista;
}

export async function subirArchivo(ruta: string, contenido: Buffer, tipo: string) {
  await asegurarCarpeta();
  const { error } = await clienteAdmin.storage
    .from(CARPETA)
    .upload(ruta, contenido, { contentType: tipo, upsert: false });
  if (error) {
    throw error;
  }
}

// Solo para deshacer una subida que no llegó a registrarse
export async function quitarSubidas(rutas: string[]) {
  if (rutas.length > 0) {
    await clienteAdmin.storage.from(CARPETA).remove(rutas);
  }
}

// Enlace que funciona solo unos minutos
export async function enlaceTemporal(ruta: string): Promise<string> {
  const { data, error } = await clienteAdmin.storage.from(CARPETA).createSignedUrl(ruta, 120);
  if (error || !data) {
    throw error ?? new Error('No se pudo generar el enlace');
  }
  return data.signedUrl;
}
