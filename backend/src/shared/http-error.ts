// Error con código HTTP y un mensaje que sí puede ver el usuario
export class HttpError extends Error {
  constructor(
    readonly status: number,
    mensaje: string,
  ) {
    super(mensaje);
  }
}
