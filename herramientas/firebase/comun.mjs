// Conexión de administración con Firebase. Solo para la PC de Iván.
// La llave (cuenta de servicio) vive FUERA del proyecto y nunca se sube a GitHub.
import { existsSync, readFileSync } from 'node:fs';
import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

export const PROYECTO = 'veredicto-ac70c';
export const LLAVE = process.env.VEREDICTO_LLAVE ?? 'C:/Users/Admin/Veredicto-secretos/cuenta-servicio.json';
export const RAIZ = new URL('../../', import.meta.url);

export function leerLlave() {
  if (!existsSync(LLAVE)) {
    console.error(`No encuentro la llave de Firebase en:\n  ${LLAVE}\nDescárgala en Firebase › Configuración del proyecto › Cuentas de servicio › Generar nueva clave privada,\ny guárdala con ese nombre en esa carpeta.`);
    process.exit(1);
  }
  const llave = JSON.parse(readFileSync(LLAVE, 'utf8'));
  if (llave.project_id !== PROYECTO) {
    console.error(`La llave es del proyecto "${llave.project_id}", no de "${PROYECTO}".`);
    process.exit(1);
  }
  return llave;
}

let db;
export function baseDeDatos() {
  if (!db) {
    initializeApp({ credential: cert(leerLlave()), projectId: PROYECTO });
    db = getFirestore();
  }
  return db;
}

/** Fecha y hora de Ecuador legible, por ejemplo "2027-01-31 23:59". */
export function enEcuador(fecha) {
  return new Date(fecha.getTime() - 5 * 3600e3).toISOString().slice(0, 16).replace('T', ' ');
}
