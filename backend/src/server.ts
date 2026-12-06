// Enciende el servidor
import { app } from './app';
import { env } from './config/env';

app.listen(env.port, () => {
  console.log(`Servidor en http://localhost:${env.port}`);
});
