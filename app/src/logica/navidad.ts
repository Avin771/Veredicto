// Tema navideño: del 24 al 26 de diciembre de 2026 completos, hora de Ecuador. Se pone y se quita solo.
// Es solo decoración, así que aquí basta con el reloj del aparato (la promo sí usa la hora del servidor).
export const NAVIDAD_DESDE = Date.parse('2026-12-24T05:00:00Z');
export const NAVIDAD_HASTA = Date.parse('2026-12-27T05:00:00Z');

export function esNavidad(ahora = Date.now()): boolean {
  // Para revisarlo en la PC antes de la fecha: http://localhost:8090/?navidad
  const lugar = (globalThis as { location?: { hostname?: string; search?: string } }).location;
  if (lugar?.hostname === 'localhost' && lugar.search?.includes('navidad')) return true;
  return ahora >= NAVIDAD_DESDE && ahora < NAVIDAD_HASTA;
}
