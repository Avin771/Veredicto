// Combinada: un pick hecho de varios. Se acierta solo si se cumplen todos; con uno que falle, falla.
import type { Estado, Marcador, Pick, Regla } from './picks.ts';

export interface Seleccion {
  inicio: string;
  deporte: Pick['deporte'];
  competicion: string;
  partido: string;
  pick: string;
  cuota?: number;
  local?: string;
  visita?: string;
  siglas?: { local: string; visita: string };
  ligaEspn?: string;
  regla?: Regla;
  /** Cómo terminó este pick de la combinada (lo pone el servidor). */
  estado?: Estado;
  marcador?: Marcador;
  conteo?: number;
}

export interface Combinada {
  titulo: string;
  nota: string;
  selecciones: Seleccion[];
}

/** Una selección como si fuera un pick suelto: así se sigue en vivo y se decide con lo mismo de siempre. */
export function pickDeSeleccion(p: Pick, k: number): Pick {
  const { cuota, ...s } = p.combinada!.selecciones[k];
  return {
    ...s,
    id: `${p.id}-s${k + 1}`,
    tipo: p.tipo,
    probabilidad: 0,
    cuotaVista: cuota ?? 0,
    cuotaMinima: 0,
    porQue: [],
    aTenerEnCuenta: [],
    estado: s.estado ?? 'pendiente',
  };
}

/** Estado de la combinada según sus picks. Con alguno anulado y ninguno fallado, queda pendiente: lo ve Iván. */
export function estadoDeCombinada(selecciones: Seleccion[]): Estado {
  if (selecciones.some((s) => s.estado === 'fallado')) return 'fallado';
  return selecciones.every((s) => s.estado === 'acertado') ? 'acertado' : 'pendiente';
}

/** "Arsenal vs Ipswich 2-0 · Espanyol vs Barcelona 1-3", con los que ya tienen marcador. */
export function resultadoDeCombinada(selecciones: Seleccion[]): string {
  return selecciones.filter((s) => s.marcador).map((s) => `${s.partido} ${s.marcador!.local}-${s.marcador!.visita}`).join(' · ');
}

/** La frase de "Cómo se decidió". */
export function comoSeDecidioCombinada(p: Pick): string | null {
  const ss = p.combinada!.selecciones;
  if (p.estado === 'acertado') return `Se cumplieron los ${ss.length} picks ✓`;
  if (p.estado !== 'fallado') return null;
  const mal = ss.filter((s) => s.estado === 'fallado');
  return mal.length ? `No se cumplió: ${mal.map((s) => `${s.partido} · ${s.pick}`).join(' y ')} ✗` : `Tenían que cumplirse los ${ss.length} picks ✗`;
}
