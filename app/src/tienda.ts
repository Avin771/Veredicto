// Android: aviso de versión nueva en Google Play y pedir calificación (las ventanas oficiales de Play).
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Actualizar from 'expo-in-app-updates';
import * as StoreReview from 'expo-store-review';

/**
 * Si hay una versión nueva en Play, se descarga en segundo plano (Play muestra su ventana).
 * Cuando termina, avisa con alLista para mostrar "Reiniciar".
 */
export async function revisarVersionNueva(alLista: () => void): Promise<() => void> {
  const quitar = Actualizar.addUpdateListener('updateDownloaded', () => alLista());
  try {
    const info = await Actualizar.checkForUpdate();
    if (info.readyToInstall) alLista();
    else if (info.updateAvailable && !info.updateInProgress) await Actualizar.startUpdate(false, { autoComplete: false });
  } catch {
    // sin Play o sin internet: no pasa nada
  }
  return quitar;
}

/** Instala la versión descargada (la app se reinicia). */
export function instalarVersionNueva() {
  Actualizar.completeUpdate().catch(() => {});
}

const DIAS = 'veredicto:dias-usados';
const PEDIDA = 'veredicto:calificacion-pedida';

/**
 * Pide calificar en un buen momento: el día que acierta uno de sus picks, si ya usó la app 3 días distintos.
 * Como mucho una vez cada 4 meses (Google, además, decide si la muestra).
 */
export async function pedirCalificacionSiToca(hoy: string, aciertoHoy: boolean): Promise<void> {
  try {
    const dias = new Set<string>(JSON.parse((await AsyncStorage.getItem(DIAS)) ?? '[]'));
    if (!dias.has(hoy)) {
      dias.add(hoy);
      await AsyncStorage.setItem(DIAS, JSON.stringify([...dias].sort().slice(-10)));
    }
    if (!aciertoHoy || dias.size < 3) return;
    const pedida = Number((await AsyncStorage.getItem(PEDIDA)) ?? 0);
    if (Date.now() - pedida < 120 * 86_400_000) return;
    if (!(await StoreReview.hasAction())) return;
    await AsyncStorage.setItem(PEDIDA, String(Date.now()));
    await StoreReview.requestReview();
  } catch {
    // no pasa nada
  }
}
