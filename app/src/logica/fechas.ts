// Fechas y horas en hora de Ecuador (UTC-5 todo el año, sin horario de verano).
// No se usa Intl para que funcione igual en cualquier teléfono.

const DESFASE_ECUADOR_MS = -5 * 60 * 60 * 1000;

const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

/** "AAAA-MM-DDTHH:MM" de este momento en Ecuador. */
export function ahoraEcuador(momento: Date = new Date()): string {
  return new Date(momento.getTime() + DESFASE_ECUADOR_MS).toISOString().slice(0, 16);
}

/** "AAAA-MM-DD" de hoy en Ecuador. */
export function hoyEcuador(momento: Date = new Date()): string {
  return ahoraEcuador(momento).slice(0, 10);
}

/** Día de un "inicio" ("2026-12-09T15:00" → "2026-12-09"). */
export function diaDe(inicio: string): string {
  return inicio.slice(0, 10);
}

/** Hora de un "inicio" ("2026-12-09T15:00" → "15:00"). */
export function horaDe(inicio: string): string {
  return inicio.slice(11, 16);
}

/** "2026-12-09" → "Miércoles 9 dic". */
export function nombreDia(dia: string): string {
  const [a, m, d] = dia.split('-').map(Number);
  const semana = new Date(Date.UTC(a, m - 1, d)).getUTCDay();
  return `${DIAS[semana]} ${d} ${MESES[m - 1]}`;
}

/** Una fecha guardada (milisegundos) → "lunes 8 dic, 23:40" en hora de Ecuador. */
export function momentoLegible(ms: number): string {
  const iso = ahoraEcuador(new Date(ms));
  const dia = nombreDia(iso.slice(0, 10));
  return `${dia.charAt(0).toLowerCase()}${dia.slice(1)}, ${iso.slice(11, 16)}`;
}
