// Conexión con la base de datos PostgreSQL (Supabase)
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Pool, PoolClient, types } from 'pg';
import { env } from './env';

// Los números grandes (bigint) llegan como texto; se convierten a número.
// Los identificadores del sistema nunca superan el límite seguro de JavaScript.
types.setTypeParser(20, (valor) => Number(valor));

const certificado = resolve(process.cwd(), 'certs/supabase.crt');

export const pool = new Pool({
  connectionString: env.databaseUrl,
  max: 5,
  // Mantiene abiertas las conexiones: abrir una nueva hasta Oregón tarda casi un segundo
  idleTimeoutMillis: 5 * 60 * 1000,
  keepAlive: true,
  // Sin certificado la conexión va cifrada pero no verifica el servidor.
  // Pendiente: agregar certs/supabase.crt antes de publicar el sistema.
  ssl: existsSync(certificado)
    ? { ca: readFileSync(certificado, 'utf8') }
    : { rejectUnauthorized: false },
});

pool.on('error', (error) => {
  console.error('Error en la conexión con la base de datos:', error.message);
});

// Ejecuta cambios indicando qué usuario los realiza (queda en la auditoría)
export async function conUsuario<T>(
  idUsuario: string,
  trabajo: (db: PoolClient) => Promise<T>,
): Promise<T> {
  // El id viene de un token ya verificado; se revisa su formato antes de usarlo
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(idUsuario)) {
    throw new Error('Identificador de usuario no válido');
  }
  const db = await pool.connect();
  try {
    // Un solo viaje a la base de datos: inicia la transacción e indica el usuario
    await db.query(`begin; select set_config('app.usuario_id', '${idUsuario}', true)`);
    const resultado = await trabajo(db);
    await db.query('commit');
    return resultado;
  } catch (error) {
    await db.query('rollback');
    throw error;
  } finally {
    db.release();
  }
}
