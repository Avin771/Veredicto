// Pregunta a Firebase si la promo "Premium gratis para todos" está abierta ahora.
import { doc, getDocFromServer } from 'firebase/firestore';
import { leerPromo, type Promo } from '../logica/promo';
import { iniciar } from './firebase';

/**
 * "config/promo_abierta" no existe: las reglas solo dejan leerlo mientras la promo está abierta,
 * con la hora del servidor. Si deja, está abierta; si lo niega, cerrada. Cambiar la hora del teléfono no sirve.
 * Lanza un error si no hay conexión.
 */
export async function consultarPromo(): Promise<{ promo: Promo | null; abierta: boolean }> {
  const { db } = iniciar();
  const promo = leerPromo((await getDocFromServer(doc(db, 'config', 'promo'))).data());
  if (!promo?.activo) return { promo, abierta: false };
  try {
    await getDocFromServer(doc(db, 'config', 'promo_abierta'));
    return { promo, abierta: true };
  } catch (e) {
    if ((e as { code?: string }).code === 'permission-denied') return { promo, abierta: false };
    throw e;
  }
}
