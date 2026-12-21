// Cifras de la sección Rendimiento (arriba del Historial).
import { reglaDe } from './decision.ts';
import type { Pick } from './picks.ts';

export interface Dia {
  dia: string; // AAAA-MM-DD
  acertados: number;
  fallados: number;
  pendientes: number;
}

/** Cuenta por día (solo los picks que ya recibe el Historial). */
export function porDia(lista: Pick[]): Dia[] {
  const m = new Map<string, Dia>();
  for (const p of lista) {
    const dia = p.inicio.slice(0, 10);
    const d = m.get(dia) ?? { dia, acertados: 0, fallados: 0, pendientes: 0 };
    if (p.estado === 'acertado') d.acertados++;
    else if (p.estado === 'fallado') d.fallados++;
    else if (p.estado === 'pendiente') d.pendientes++;
    m.set(dia, d);
  }
  return [...m.values()].sort((a, b) => a.dia.localeCompare(b.dia));
}

/** Aciertos acumulados, un punto por cada día que ya tuvo picks terminados. */
export function acumulado(dias: Dia[]): { dia: string; total: number }[] {
  let total = 0;
  return dias
    .filter((d) => d.acertados + d.fallados > 0)
    .map((d) => {
      total += d.acertados;
      return { dia: d.dia, total };
    });
}

export type Tono = 'alto' | 'medio' | 'bajo' | 'enJuego' | 'vacio';

/** Color del día: 80% o más, 50–79%, menos de 50%, todavía en juego, o sin picks. */
export function tonoDelDia(d: Dia | undefined): Tono {
  if (!d) return 'vacio';
  const cerrados = d.acertados + d.fallados;
  if (cerrados === 0) return d.pendientes > 0 ? 'enJuego' : 'vacio';
  if (d.pendientes > 0) return 'enJuego';
  const pct = d.acertados / cerrados;
  return pct >= 0.8 ? 'alto' : pct >= 0.5 ? 'medio' : 'bajo';
}

/** Casillas del mes, de lunes a domingo; null son los huecos antes del día 1. */
export function casillasDelMes(mes: string): (string | null)[] {
  const [a, m] = mes.split('-').map(Number);
  const primero = new Date(Date.UTC(a, m - 1, 1)).getUTCDay(); // 0 = domingo
  const huecos = (primero + 6) % 7;
  const dias = new Date(Date.UTC(a, m, 0)).getUTCDate();
  const r: (string | null)[] = Array(huecos).fill(null);
  for (let d = 1; d <= dias; d++) r.push(`${mes}-${String(d).padStart(2, '0')}`);
  return r;
}

export interface Mercado {
  nombre: string;
  acertados: number;
  cerrados: number;
}

/** Acierto por tipo de pick. Solo los que ya tienen picks terminados. */
export function porMercado(lista: Pick[]): Mercado[] {
  const nombres = ['Goles (más/menos)', 'Totales de hockey', 'Ganador', 'Otros'];
  const m = new Map<string, Mercado>(nombres.map((n) => [n, { nombre: n, acertados: 0, cerrados: 0 }]));
  for (const p of lista) {
    if (p.estado !== 'acertado' && p.estado !== 'fallado') continue;
    const r = reglaDe(p);
    const nombre = r?.tipo === 'total_goles' ? (p.deporte === 'hockey' ? 'Totales de hockey' : p.deporte === 'futbol' ? 'Goles (más/menos)' : 'Otros') : r?.tipo === 'ganador' ? 'Ganador' : 'Otros';
    const x = m.get(nombre)!;
    x.cerrados++;
    if (p.estado === 'acertado') x.acertados++;
  }
  return [...m.values()].filter((x) => x.cerrados > 0);
}
