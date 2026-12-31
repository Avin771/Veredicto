// Días sin picks avisados por Iván: en vez de "Hoy no hay picks" sale su mensaje. Si ese día se publica algo, mandan los picks.
export interface Descanso {
  subtitulo: string;
  texto: string;
  detalle: string;
  premium: string;
}

const DESCANSOS: Record<string, Descanso> = {
  '2027-01-01': {
    subtitulo: 'hoy descansamos',
    texto: '¡Feliz Año Nuevo! 🎉',
    detalle: 'Hoy no hay picks: disfruta el día con los tuyos. Mañana volvemos con todo.',
    premium: 'Hoy descansamos por Año Nuevo. Mañana volvemos con todo.',
  },
};

export function descansoDe(hoy: string): Descanso | null {
  return DESCANSOS[hoy] ?? null;
}
