// Herramienta de mantenimiento: cambia la contraseña del administrador en Supabase Auth
import 'dotenv/config';
import readline from 'node:readline';
import { createClient } from '@supabase/supabase-js';

const CORREO = 'admin@sadm6.local';
const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });

function preguntarOculto(texto) {
  return new Promise((resolver) => {
    const escribir = rl._writeToOutput;
    rl.question(texto, (respuesta) => {
      rl._writeToOutput = escribir;
      process.stdout.write('\n');
      resolver(respuesta);
    });
    rl._writeToOutput = () => {};
  });
}

function cliente(clave) {
  return createClient(process.env.SUPABASE_URL, clave, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

try {
  for (const nombre of ['SUPABASE_URL', 'SUPABASE_PUBLISHABLE_KEY', 'SUPABASE_SECRET_KEY']) {
    if (!process.env[nombre]) throw new Error(`Falta ${nombre} en el archivo .env`);
  }

  const nueva = await preguntarOculto('Contrasena NUEVA (no se muestra): ');
  const repetida = await preguntarOculto('Repita la contrasena          : ');

  if (nueva !== repetida) throw new Error('Las contrasenas no coinciden');
  if (nueva.length < 8 || nueva.length > 72) throw new Error('Use entre 8 y 72 caracteres');
  if (nueva !== nueva.trim()) throw new Error('No use espacios al inicio ni al final');

  const admin = cliente(process.env.SUPABASE_SECRET_KEY);
  const lista = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (lista.error) throw lista.error;
  const usuario = lista.data.users.find((u) => u.email === CORREO);
  if (!usuario) throw new Error(`No existe el usuario ${CORREO} en Authentication`);

  const cambio = await admin.auth.admin.updateUserById(usuario.id, { password: nueva });
  if (cambio.error) throw cambio.error;

  // Comprueba que Supabase acepta la contraseña nueva
  const prueba = cliente(process.env.SUPABASE_PUBLISHABLE_KEY);
  const ingreso = await prueba.auth.signInWithPassword({ email: CORREO, password: nueva });
  if (ingreso.error) throw ingreso.error;
  await prueba.auth.signOut({ scope: 'local' });

  console.log('\nCONTRASENA CAMBIADA CORRECTAMENTE');
  console.log('Ahora puede ejecutar PROBAR_LOGIN con el usuario: admin');
} catch (error) {
  console.log(`\nNo se pudo cambiar: ${error.message}`);
} finally {
  rl.close();
}
