// Días sin picks avisados por Iván: en vez de "Hoy no hay picks" sale su mensaje. Si ese día se publica algo, mandan los picks.
import { ahoraEcuador } from './fechas.ts';

export interface Descanso {
  /** Hasta esta hora se siguen viendo los picks del día anterior, para saber cómo terminó el último partido. */
  desde: string;
  diaAnterior: string;
  subtitulo: string;
  texto: string;
  detalle: string;
  premium: string;
}

const DESCANSOS: Record<string, Descanso> = {
  '2027-01-01': {
    desde: '02:00',
    diaAnterior: '2026-12-31',
    subtitulo: 'hoy descansamos',
    texto: '¡Feliz Año Nuevo! 🎉',
    detalle: 'Hoy no hay picks: disfruta el día con los tuyos. Mañana volvemos con todo.',
    premium: 'Hoy descansamos por Año Nuevo. Mañana volvemos con todo.',
  },
};

export function descansoDe(hoy: string): Descanso | null {
  return DESCANSOS[hoy] ?? null;
}

/** El día cuyos picks se muestran. Es hoy, salvo en la madrugada de un día de descanso: todavía el anterior. */
export function diaEnPantalla(momento: Date = new Date()): string {
  const [dia, hora] = ahoraEcuador(momento).split('T');
  const d = descansoDe(dia);
  return d && hora < d.desde ? d.diaAnterior : dia;
}
