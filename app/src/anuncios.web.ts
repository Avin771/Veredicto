// Web: no hay anuncios (AdMob es solo para la app de Android).
export const anunciosDisponibles = false;
export type ResultadoVideo = 'premio' | 'cerrado' | 'sin-video';
export async function prepararAnuncios(): Promise<boolean> {
  return false;
}
export async function verVideo(): Promise<ResultadoVideo> {
  return 'sin-video';
}
export const ID_BARRA: string | null = null;
export async function cargarIntersticial(): Promise<void> {}
export async function intersticialAntesDeAbrir(): Promise<void> {}
