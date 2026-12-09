// Dirección del archivo de picks en internet (GitHub de Iván, repositorio "veredicto").
// Se puede cambiar al probar con la variable EXPO_PUBLIC_PICKS_URL.
export const URL_PICKS: string =
  process.env.EXPO_PUBLIC_PICKS_URL ??
  'https://raw.githubusercontent.com/Avin771/veredicto/main/datos/picks.json';
