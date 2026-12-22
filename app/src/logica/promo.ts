// Promo "Premium gratis para todos" (config/promo en Firestore).
// Si está abierta o no lo decide el servidor (las reglas, con su hora), no el teléfono: ver nube/promo.ts.
// Aquí solo están los textos y cada cuánto volver a preguntar.

export interface Promo {
  activo: boolean;
  inicio: number;
  fin: number;
  titulo: string;
  mensaje: string;
  /** Promo de prueba: no deja anotado el mensaje del día siguiente. */
  prueba: boolean;
}

/** Lee config/promo. Si falta algo o está mal escrito, no hay promo. */
export function leerPromo(d: Record<string, unknown> | undefined): Promo | null {
  const ms = (v: unknown) => (v && typeof (v as { toMillis?: unknown }).toMillis === 'function' ? (v as { toMillis(): number }).toMillis() : NaN);
  if (!d) return null;
  const inicio = ms(d.inicio);
  const fin = ms(d.fin);
  if (!(fin > inicio)) return null;
  const texto = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
  return { activo: d.activo === true, inicio, fin, titulo: texto(d.titulo) || 'Regalo', mensaje: texto(d.mensaje), prueba: d.prueba === true };
}

/** "Regalo de Navidad: Premium gratis hasta las 23:59 (hora Ecuador)". El fin es el primer minuto cerrado. */
export function textoFranja(p: Promo): string {
  const hora = new Date(p.fin - 60_000 - 5 * 3600_000).toISOString().slice(11, 16);
  return `${p.titulo}: Premium gratis hasta las ${hora} (hora Ecuador)`;
}

const MIN = 60_000;

/** En cuántos milisegundos volver a preguntar: justo al abrir o cerrar, cada 10 segundos en los 2 minutos siguientes
 * (el reloj del teléfono puede ir algo adelantado), cada minuto cerca de esas horas y si no, cada 5. */
export function proximaRevision(p: Promo | null, abierta: boolean, ahora: number): number {
  if (!p?.activo) return 5 * MIN;
  const bordes = [p.inicio, p.fin];
  if (bordes.some((b) => ahora >= b && ahora < b + 2 * MIN)) return 10_000;
  const cerca = abierta || bordes.some((b) => Math.abs(ahora - b) < 15 * MIN);
  const alBorde = bordes.filter((b) => b > ahora).map((b) => b - ahora + 1500);
  return Math.min(cerca ? MIN : 5 * MIN, ...alBorde);
}

/** El mensaje "¿Te gustó el Premium?" sale solo el día siguiente a la promo, a quien la usó. */
export function tocaMensaje(finUsada: number, ahora: number): boolean {
  return ahora >= finUsada && ahora < finUsada + 24 * 60 * MIN;
}
