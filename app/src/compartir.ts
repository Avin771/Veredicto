// Android: la app instalada no trae cómo armar imágenes, así que se comparte el texto.
// (La imagen llegará cuando se arme el APK nuevo para Play Store.)
import { Share } from 'react-native';
import { textoDeTarjeta, type TarjetaDia } from './logica/compartir';

export const sePuedeGuardar = false;

export async function compartirTarjeta(t: TarjetaDia): Promise<string | null> {
  try {
    await Share.share({ message: textoDeTarjeta(t) });
    return null;
  } catch {
    return 'No se pudo abrir el menú de compartir.';
  }
}

export async function guardarTarjeta(_t: TarjetaDia): Promise<string | null> {
  return null;
}
