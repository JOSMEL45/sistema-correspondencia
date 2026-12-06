// Revisión de archivos recibidos: nombre legible y tipo verdadero
export interface ArchivoRecibido {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

// El navegador envía el nombre en otra codificación; se corrige para las tildes
export function nombreLegible(archivo: ArchivoRecibido, porDefecto: string): string {
  const nombre = Buffer.from(archivo.originalname, 'latin1').toString('utf8');
  return nombre.replace(/[\\/\u0000-\u001f]/g, '_').slice(0, 200) || porDefecto;
}

// Se mira el contenido, no la extensión: un PDF empieza con "%PDF-"
export function tipoReal(archivo: ArchivoRecibido): 'application/pdf' | 'image/jpeg' | 'image/png' | null {
  const b = archivo.buffer;
  if (b.subarray(0, 5).toString('latin1') === '%PDF-') {
    return 'application/pdf';
  }
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) {
    return 'image/jpeg';
  }
  if (b.subarray(0, 8).toString('hex') === '89504e470d0a1a0a') {
    return 'image/png';
  }
  return null;
}
