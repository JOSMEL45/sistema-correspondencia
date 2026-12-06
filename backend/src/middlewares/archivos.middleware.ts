// Recibe archivos enviados desde un formulario (se guardan en memoria, no en el disco)
import multer from 'multer';

export const MAX_ARCHIVOS = 10;

export const recibirPdf = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024, files: MAX_ARCHIVOS, fields: 20, fieldSize: 10_000 },
}).array('documentos', MAX_ARCHIVOS);

// Formulario de derivación: una foto obligatoria y PDF opcionales
export const recibirDerivacion = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024, files: MAX_ARCHIVOS + 1, fields: 20, fieldSize: 10_000 },
}).fields([
  { name: 'foto', maxCount: 1 },
  { name: 'documentos', maxCount: MAX_ARCHIVOS },
]);
