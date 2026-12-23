// Cuentas para activar o renovar Premium desde "Opciones de desarrollador".
// Igual que herramientas/firebase/premium.mjs: vence a las 23:59:59 (Ecuador) del último día.

/** "Permanente" = 1 de enero de 2100. */
export const PERMANENTE = Date.parse('2100-01-01T00:00:00-05:00');

export type Duracion = 30 | 90 | 365 | 'permanente';
export const DURACIONES: { valor: Duracion; texto: string }[] = [
  { valor: 30, texto: '30 días' },
  { valor: 90, texto: '3 meses' },
  { valor: 365, texto: '1 año' },
  { valor: 'permanente', texto: 'Permanente' },
];

const finDelDia = (dia: string) => Date.parse(`${dia}T23:59:59-05:00`);
const sumarDias = (dia: string, n: number) => new Date(Date.parse(`${dia}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
const diaDe = (ms: number) => new Date(ms - 5 * 3600e3).toISOString().slice(0, 10);

/**
 * Hasta cuándo queda el Premium.
 * Si todavía tiene Premium vigente, se suma desde su vencimiento (renovar no le quita días);
 * si no tiene o ya venció, se cuenta desde hoy.
 */
export function hastaPara(d: Duracion, ahora: number, vencimientoActual?: number | null): number {
  if (d === 'permanente') return PERMANENTE;
  const base = vencimientoActual && vencimientoActual > ahora ? diaDe(vencimientoActual) : diaDe(ahora);
  return finDelDia(sumarDias(base, d));
}

/** El correo limpio, o null si no parece un correo. Al pegar se cuelan espacios, caracteres invisibles, "mailto:" o <>: se quitan. */
export function correoLimpio(c: string): string | null {
  const correo = c.replace(/[\s\p{Cf}\p{Cc}<>"]/gu, '').toLowerCase().replace(/^mailto:/, '').replace(/[.,;]+$/, '');
  return /^[^\s@/,;:]+@[^\s@/,;:]+\.[^\s@/,;:]+$/.test(correo) ? correo : null;
}

export interface EntradaPremium {
  correo: string;
  hasta: number;
  tipo: string;
  nota?: string;
}

/** Cómo se ve cada uno en la lista: vigente, vence pronto (3 días) o vencido. */
export function estadoPremium(hasta: number, ahora: number): 'permanente' | 'vigente' | 'pronto' | 'vencido' {
  if (hasta >= PERMANENTE) return 'permanente';
  if (hasta < ahora) return 'vencido';
  return hasta - ahora <= 3 * 864e5 ? 'pronto' : 'vigente';
}
