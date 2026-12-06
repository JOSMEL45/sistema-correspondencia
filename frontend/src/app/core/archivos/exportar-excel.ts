// Descarga una tabla como archivo CSV que Excel abre directamente (con tildes y separador ;)
export function exportarExcel(nombre: string, columnas: string[], filas: (string | number | null)[][]): void {
  const celda = (valor: string | number | null) => {
    const texto = valor === null || valor === undefined ? '' : String(valor);
    return /[";\n\r]/.test(texto) ? `"${texto.replace(/"/g, '""')}"` : texto;
  };
  const contenido = [columnas, ...filas].map((fila) => fila.map(celda).join(';')).join('\r\n');
  // El BOM (﻿) le indica a Excel que el archivo está en UTF-8
  const archivo = new Blob(['﻿' + contenido], { type: 'text/csv;charset=utf-8' });
  const enlace = document.createElement('a');
  enlace.href = URL.createObjectURL(archivo);
  enlace.download = `${nombre}.csv`;
  enlace.click();
  URL.revokeObjectURL(enlace.href);
}
