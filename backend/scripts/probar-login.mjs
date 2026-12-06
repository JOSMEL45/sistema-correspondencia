// Herramienta de prueba: inicia sesión, consulta la sesión y la cierra
import readline from 'node:readline';

const API = process.env.API_URL ?? 'http://localhost:3000/api/auth';
const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });

function preguntar(texto, oculto = false) {
  return new Promise((resolver) => {
    const escribir = rl._writeToOutput;
    rl.question(texto, (respuesta) => {
      if (oculto) {
        rl._writeToOutput = escribir;
        process.stdout.write('\n');
      }
      resolver(respuesta);
    });
    if (oculto) rl._writeToOutput = () => {};
  });
}

async function llamar(ruta, opciones) {
  const respuesta = await fetch(API + ruta, opciones);
  const cuerpo = respuesta.status === 204 ? {} : await respuesta.json();
  return { codigo: respuesta.status, cuerpo };
}

try {
  const usuario = await preguntar('Usuario: ');
  const contrasena = await preguntar('Contrasena (no se muestra al escribir): ', true);

  const login = await llamar('/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ usuario, contrasena }),
  });
  if (login.codigo !== 200) {
    console.log(`\nNo se pudo iniciar sesion (${login.codigo}): ${login.cuerpo.message}`);
  } else {
    const headers = { Authorization: `Bearer ${login.cuerpo.token}` };
    const sesion = await llamar('/sesion', { headers });
    const u = sesion.cuerpo;
    if (sesion.codigo !== 200) throw new Error(u.message);
    console.log('\nINICIO DE SESION CORRECTO');
    console.log(`Nombre : ${u.nombres} ${u.apellidos}`);
    console.log(`Rol    : ${u.rol}`);
    console.log(`Cargo  : ${u.cargo}`);
    console.log(`Unidad : ${u.unidad}`);
    const salida = await llamar('/logout', { method: 'POST', headers });
    console.log(salida.codigo === 204 ? 'Sesion cerrada correctamente' : `Error al cerrar: ${salida.cuerpo.message}`);
  }
} catch (error) {
  console.log(`\nError: ${error.message}`);
  console.log('Revise que la ventana del backend este encendida.');
} finally {
  rl.close();
}
