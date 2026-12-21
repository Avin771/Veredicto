// Textos de la pantalla "Premium activado".

export interface PremiumParaTexto {
  hasta: number | null;
  /** fundador, privado, permanente o play (suscripción de Google Play). */
  tipo?: string;
  /** Solo en suscripciones de Play: mensual, trimestral o anual. */
  plan?: string;
}

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const PERMANENTE = Date.parse('2099-01-01T00:00:00Z');
const NOMBRE_PLAN: Record<string, string> = { mensual: 'Plan mensual', trimestral: 'Plan trimestral', anual: 'Plan anual' };

/** "21 ene" en hora de Ecuador; con el año si no es el año en curso. */
export function fechaCorta(ms: number, ahora = Date.now()): string {
  const d = new Date(ms - 5 * 3600e3);
  const anio = new Date(ahora - 5 * 3600e3).getUTCFullYear();
  const base = `${d.getUTCDate()} ${MESES[d.getUTCMonth()]}`;
  return d.getUTCFullYear() === anio ? base : `${base} ${d.getUTCFullYear()}`;
}

/** La línea pequeña de abajo: el plan real y cuándo se renueva o vence. */
export function textoDelPlan(p: PremiumParaTexto, ahora = Date.now()): string {
  if (p.hasta === null || p.hasta >= PERMANENTE || p.tipo === 'permanente') return 'Premium sin fecha de vencimiento';
  const fecha = fechaCorta(p.hasta, ahora);
  if (p.tipo === 'play') {
    return `${NOMBRE_PLAN[p.plan ?? ''] ?? 'Suscripción'} · se renueva el ${fecha} · cancélalo cuando quieras en Google Play`;
  }
  if (p.tipo === 'fundador') return `Plan Fundador · activo hasta el ${fecha}`;
  return `Premium activo hasta el ${fecha}`;
}

/** "Se desbloquearon los 4 picks premium de hoy." según cuántos hay hoy. */
export function textoDesbloqueados(cantidad: number): string {
  if (cantidad <= 0) return 'Los picks premium se publican cada día a las 00:00.';
  if (cantidad === 1) return 'Se desbloqueó el pick premium de hoy.';
  return `Se desbloquearon los ${cantidad} picks premium de hoy.`;
}

/** ¿Ya venció de verdad? Solo cuenta si hay fecha; un error de lectura (sin fecha) no cuenta. */
export function vencioDeVerdad(p: { activo: boolean; hasta: number | null }, ahora = Date.now()): boolean {
  return !p.activo && p.hasta !== null && p.hasta <= ahora;
}
