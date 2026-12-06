export interface Usuario {
  id: string;
  nombreUsuario: string;
  nombres: string;
  apellidos: string;
  rol: string;
  cargo: string;
  idUnidad: number;
  unidad: string;
  esDespacho: boolean;
  esArchivo: boolean;
  activo: boolean;
  debeCambiarContrasena: boolean;
}

export interface RespuestaLogin {
  token: string;
  tokenRenovacion: string;
  expiraEn: number;
  usuario: Usuario;
}
