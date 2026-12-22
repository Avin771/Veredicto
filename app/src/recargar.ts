import * as Updates from 'expo-updates';

/** Vuelve a abrir la app (para poner o quitar el tema navideño si estaba abierta a las 00:00). */
export function recargar(): void {
  Updates.reloadAsync().catch(() => {});
}
