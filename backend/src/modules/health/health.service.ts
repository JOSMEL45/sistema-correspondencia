// Servicio: contiene la lógica del negocio
import { pool } from '../../config/database';

export function getStatus() {
  return { status: 'ok', fecha: new Date().toISOString() };
}

export async function getDatabaseStatus() {
  const { rows } = await pool.query('select count(*)::int as total from tipos_tramite');
  return { status: 'ok', baseDeDatos: 'conectada', tiposDeTramite: rows[0].total };
}
