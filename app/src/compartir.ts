// Android: se toma una foto de la tarjeta de la pantalla Compartir y se abre el menú de compartir con la imagen.
// Si algo falla, se comparte el texto, como antes.
import { Share } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
import { textoDeTarjeta, type TarjetaDia } from './logica/compartir';

export const sePuedeGuardar = false;
export const conImagen = true;

export async function compartirTarjeta(t: TarjetaDia, vista?: unknown): Promise<string | null> {
  try {
    if (vista && (await Sharing.isAvailableAsync())) {
      const uri = await captureRef(vista as Parameters<typeof captureRef>[0], { format: 'png', quality: 1, result: 'tmpfile' });
      await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: 'Compartir mi día en Veredicto' });
      return null;
    }
  } catch {
    // se sigue con el texto
  }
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
