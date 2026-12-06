// Clientes de Supabase Auth (solo se usan en el servidor)
import { createClient } from '@supabase/supabase-js';
import { env } from './env';

const opciones = { auth: { persistSession: false, autoRefreshToken: false } };

// Un cliente nuevo por petición, para no mezclar sesiones entre usuarios
export function clientePublico() {
  return createClient(env.supabaseUrl, env.supabasePublishableKey, opciones);
}

// Cliente compartido solo para verificar tokens (no guarda sesiones)
export const clienteVerificador = createClient(
  env.supabaseUrl,
  env.supabasePublishableKey,
  opciones,
);

// Cliente con la clave secreta: nunca debe llegar al navegador
export const clienteAdmin = createClient(env.supabaseUrl, env.supabaseSecretKey, opciones);
