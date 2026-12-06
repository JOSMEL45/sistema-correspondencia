// Lee la configuración desde el archivo .env
import 'dotenv/config';

function obligatoria(nombre: string): string {
  const valor = process.env[nombre]?.trim();
  if (!valor) {
    throw new Error(`Falta ${nombre} en el archivo .env`);
  }
  return valor;
}

export const env = {
  port: Number(process.env.PORT ?? 3000),
  frontendUrl: process.env.FRONTEND_URL ?? 'http://localhost:4200',
  databaseUrl: obligatoria('DATABASE_URL'),
  supabaseUrl: obligatoria('SUPABASE_URL'),
  supabasePublishableKey: obligatoria('SUPABASE_PUBLISHABLE_KEY'),
  supabaseSecretKey: obligatoria('SUPABASE_SECRET_KEY'),
};
