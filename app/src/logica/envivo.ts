// Marcador en vivo de los picks, leído del marcador público de ESPN (permite leerlo desde la web).
// Solo informa: el resultado oficial del pick lo sigue marcando Iván.
import { enPuntos, lineaDeEquipo, reglaDe } from './decision.ts';
import { equipos, type Marcador, type Pick } from './picks.ts';

export type Fase = 'antes' | 'jugando' | 'final';
export interface EnVivo {
  fase: Fase;
  marcador: Marcador;
  reloj: string; // "67'", "2.º periodo 12:30", "Descanso", "Final"
  /** Número del partido en ESPN (para pedir sus estadísticas). */
  id?: string;
  /** Número en ESPN del equipo que es el local del pick (ESPN a veces los tiene al revés). */
  idLocal?: string;
  /** Marcador sin prórroga ni penales (suma de los periodos normales), si ESPN lo da. */
  reglamentario?: Marcador;
  /** Se fue a prórroga (o a penales / tanda de shootout). */
  prorroga?: boolean;
  /** Suspendido, aplazado, cancelado o abandonado: no se marca solo. */
  suspendido?: boolean;
}

const LIGAS: Record<string, string> = {
  NHL: 'hockey/nhl',
  NBA: 'basketball/nba',
  NFL: 'football/nfl',
  'Premier League': 'soccer/eng.1',
  Championship: 'soccer/eng.2',
  LaLiga: 'soccer/esp.1',
  'LaLiga 2': 'soccer/esp.2',
  'Serie A': 'soccer/ita.1',
  Bundesliga: 'soccer/ger.1',
  '2. Bundesliga': 'soccer/ger.2',
  'Ligue 1': 'soccer/fra.1',
  'Liga de Portugal': 'soccer/por.1',
  'Liga Saudí': 'soccer/ksa.1',
  'Superliga turca': 'soccer/tur.1',
  'A-League': 'soccer/aus.1',
  Champions: 'soccer/uefa.champions',
  'Supercopa de Italia': 'soccer/ita.super_cup',
  'Europa League': 'soccer/uefa.europa',
  'Conference League': 'soccer/uefa.europa.conf',
};

/** Ruta de ESPN para la liga del pick ("hockey/nhl", "soccer/eng.1"), o null si no se conoce. */
export function rutaEspn(p: Pick): string | null {
  if (p.combinada) return null; // cada pick de la combinada se sigue aparte
  if (p.ligaEspn) {
    if (p.ligaEspn === 'nhl') return 'hockey/nhl';
    if (p.ligaEspn === 'nba') return 'basketball/nba';
    if (p.ligaEspn === 'nfl') return 'football/nfl';
    return `soccer/${p.ligaEspn}`;
  }
  return LIGAS[p.competicion] ?? null;
}

/** Milisegundos del inicio (la hora del pick es de Ecuador). */
export const inicioMs = (p: Pick) => Date.parse(`${p.inicio}:00-05:00`);

/** ¿Vale la pena buscar el marcador? Desde 10 min antes hasta 4 h después del inicio, y si aún no está marcado. */
export function tocaSeguir(p: Pick, ahora: number): boolean {
  if (p.estado !== 'pendiente' || !rutaEspn(p)) return false;
  const i = inicioMs(p);
  return ahora >= i - 10 * 60_000 && ahora <= i + 4 * 3600_000;
}

const limpio = (t: string) =>
  t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(' ').filter((w) => w.length >= 3 && !['club', 'the'].includes(w));

/** Parecido entre el nombre del pick y el de ESPN: cuántas palabras comparten. */
function parecido(nuestro: string, deEllos: string[]): number {
  const a = new Set(limpio(nuestro));
  let mejor = 0;
  for (const n of deEllos) mejor = Math.max(mejor, limpio(n).filter((w) => a.has(w)).length);
  return mejor;
}

interface Competidor { homeAway: string; score?: string; linescores?: { value?: number }[]; team: { id?: string; displayName?: string; shortDisplayName?: string; abbreviation?: string; location?: string; name?: string } }
export interface Evento { id?: string; date: string; status: { displayClock?: string; period?: number; type: { state: string; name?: string; shortDetail?: string; completed?: boolean } }; competitions: { competitors: Competidor[] }[] }

/** Busca el partido del pick entre los de ESPN y lo traduce. */
export function leerEvento(p: Pick, eventos: Evento[]): EnVivo | null {
  const [l, v] = p.local && p.visita ? [p.local, p.visita] : equipos(p.partido);
  let mejor: { ev: Evento; puntos: number; local: Competidor; visita: Competidor } | null = null;
  for (const ev of eventos) {
    const cs = ev.competitions?.[0]?.competitors ?? [];
    const casa = cs.find((c) => c.homeAway === 'home');
    const fuera = cs.find((c) => c.homeAway === 'away');
    if (!casa || !fuera) continue;
    const nombres = (c: Competidor) => [c.team.displayName, c.team.shortDisplayName, c.team.location, c.team.name].filter(Boolean) as string[];
    const sig = (c: Competidor, s?: string) => (s && c.team.abbreviation?.toUpperCase() === s.toUpperCase() ? 2 : 0);
    // Se prueban los dos órdenes: a veces el "local" del pick es el visitante para ESPN.
    const derecho = parecido(l, nombres(casa)) + parecido(v, nombres(fuera)) + sig(casa, p.siglas?.local) + sig(fuera, p.siglas?.visita);
    const reves = parecido(l, nombres(fuera)) + parecido(v, nombres(casa)) + sig(fuera, p.siglas?.local) + sig(casa, p.siglas?.visita);
    const puntos = Math.max(derecho, reves);
    const cerca = Math.abs(Date.parse(ev.date) - inicioMs(p)) <= 3 * 3600_000;
    if (cerca && puntos >= 2 && (!mejor || puntos > mejor.puntos)) {
      mejor = derecho >= reves ? { ev, puntos, local: casa, visita: fuera } : { ev, puntos, local: fuera, visita: casa };
    }
  }
  if (!mejor) return null;
  const t = mejor.ev.status.type;
  const fase: Fase = t.state === 'post' || t.completed ? 'final' : t.state === 'in' ? 'jugando' : 'antes';
  // Periodos normales: 2 tiempos en fútbol, 3 en hockey, 4 cuartos en básquet.
  const normales = p.deporte === 'futbol' ? 2 : p.deporte === 'hockey' ? 3 : 4;
  const periodos = (c: Competidor) => (c.linescores ?? []).map((x) => Number(x.value ?? 0) || 0);
  const pl = periodos(mejor.local);
  const pv = periodos(mejor.visita);
  const suma = (xs: number[]) => xs.slice(0, normales).reduce((a, b) => a + b, 0);
  return {
    fase,
    marcador: { local: Number(mejor.local.score ?? 0) || 0, visita: Number(mejor.visita.score ?? 0) || 0 },
    reloj: relojEnEspanol(t.shortDetail ?? '', fase, p.deporte === 'hockey'),
    id: mejor.ev.id,
    idLocal: mejor.local.team.id,
    ...(pl.length >= normales && pv.length >= normales ? { reglamentario: { local: suma(pl), visita: suma(pv) } } : {}),
    prorroga: Math.max(pl.length, pv.length) > normales || /OT|SO|AET|Pen|ET/i.test(t.shortDetail ?? ''),
    suspendido: /POSTPONED|SUSPENDED|CANCELED|CANCELLED|ABANDONED|FORFEIT|DELAYED/i.test(t.name ?? '') || /Postponed|Suspended|Canceled|Abandoned/i.test(t.shortDetail ?? ''),
  };
}

/** "67'" se queda; "HT" → Descanso; "2nd 12:30" → "2.º periodo 12:30"; "Final/OT" → "Final (prórroga)". */
export function relojEnEspanol(t: string, fase: Fase, hockey: boolean): string {
  const s = t.trim();
  if (fase === 'final') return /OT|SO|AET|Pen/i.test(s) ? (hockey ? 'Final (con prórroga)' : 'Final (prórroga)') : 'Final';
  if (fase === 'antes') return 'Por empezar';
  // Básquet: "End of 1st" es la pausa entre cuartos.
  const fin = /^end of (?:the )?(\d)(?:st|nd|rd|th)/i.exec(s);
  if (fin && !hockey) return fin[1] === '2' ? 'Descanso' : `Fin del ${fin[1]}.º cuarto`;
  if (/^HT$|half ?time|intermission|^end of/i.test(s)) return 'Descanso';
  const periodo = /^(\d)(?:st|nd|rd|th)\s+(\d{1,2}:\d{2})$/i.exec(s);
  if (periodo) return `${periodo[1]}.º periodo ${periodo[2]}`;
  // En el último minuto, la NBA manda segundos con decimales: "45.2 - 4th".
  const cuarto = /^(\d{1,2}:\d{2}|\d{1,2}(?:\.\d)?) - (\d)(?:st|nd|rd|th)$/i.exec(s);
  if (cuarto) return `${cuarto[2]}.º ${hockey ? 'periodo' : 'cuarto'} ${cuarto[1]}`;
  const prorroga = /^(?:(\d{1,2}:\d{2}|\d{1,2}(?:\.\d)?) - )?\d?OT\s*(\d{1,2}:\d{2})?$/i.exec(s);
  if (prorroga) return `Prórroga ${prorroga[1] ?? prorroga[2] ?? ''}`.trim();
  if (/^SO$/i.test(s)) return 'Penales';
  return s;
}

export interface Avance {
  texto: string;
  bien: boolean; // en lima si va a favor
  barra?: number; // 0..1, solo para "más de X goles"
}

/** Cómo va el pick con el marcador de ahora. Nunca da nada por seguro salvo lo que ya pasó. */
export function comoVa(p: Pick, m: Marcador, fase: Fase): Avance | null {
  if (fase === 'antes') return null;
  // Goles o puntos de un solo equipo: "Suns: más de 111.5 puntos".
  const suya = lineaDeEquipo(p);
  if (suya) {
    const lleva = m[suya.equipo];
    if (suya.lado === 'menos') {
      if (lleva > suya.linea) return { texto: 'Ya pasó la línea ✗', bien: false };
      return { texto: fase === 'final' ? 'Se cumplió ✓' : `${suya.nombre} lleva ${lleva} · por ahora va bien`, bien: true };
    }
    const meta = Math.floor(suya.linea) + 1;
    if (lleva >= meta) return { texto: 'Ya se cumple ✓', bien: true, barra: 1 };
    return { texto: fase === 'final' ? 'No llegó ✗' : `${suya.nombre} lleva ${lleva} de ${meta} ${suya.unidad}`, bien: false, barra: lleva / meta };
  }
  const regla = reglaDe(p);
  if (!regla) return null;
  const total = m.local + m.visita;
  const unidad = enPuntos(p) ? 'puntos' : 'goles';
  if (regla.tipo === 'total_goles' && typeof regla.linea === 'number') {
    if (regla.lado === 'menos') {
      if (total > regla.linea) return { texto: 'Ya pasó la línea ✗', bien: false };
      return { texto: fase === 'final' ? 'Se cumplió ✓' : 'Por ahora va bien', bien: true };
    }
    const meta = Math.floor(regla.linea) + 1;
    if (total >= meta) return { texto: 'Ya se cumple ✓', bien: true, barra: 1 };
    const faltan = meta - total;
    return { texto: fase === 'final' ? 'No llegó ✗' : `Falta${faltan === 1 ? '' : 'n'} ${faltan} ${faltan === 1 ? (unidad === 'goles' ? 'gol' : 'punto') : unidad}`, bien: false, barra: total / meta };
  }
  if (regla.tipo === 'ganador' && (regla.equipo === 'local' || regla.equipo === 'visita')) {
    const nuestro = regla.equipo === 'local' ? m.local : m.visita;
    const otro = regla.equipo === 'local' ? m.visita : m.local;
    if (fase === 'final') return nuestro > otro ? { texto: 'Ganó ✓', bien: true } : { texto: 'No ganó ✗', bien: false };
    if (nuestro > otro) return { texto: 'Por ahora va ganando', bien: true };
    return { texto: nuestro === otro ? 'Por ahora empatan' : 'Por ahora va perdiendo', bien: false };
  }
  return null;
}

/** Un solo partido del marcador de ESPN. */
export const urlEvento = (ruta: string, id: string) => `https://site.api.espn.com/apis/site/v2/sports/${ruta}/scoreboard/${id}`;

/** Cada cuánto se mira un partido en juego: la NHL y la NBA cambian muy rápido. */
export const cadaCuanto = (p: Pick) => (p.deporte === 'futbol' ? 30_000 : 5_000);

/** Fecha que pide ESPN (AAAAMMDD), la del día del partido en Ecuador. */
export const fechaEspn = (p: Pick) => p.inicio.slice(0, 10).replace(/-/g, '');

/** Lee el marcador en vivo de un pick. Sin conexión o sin datos, devuelve null (no se muestra nada). */
export async function buscarEnVivo(p: Pick, id?: string): Promise<EnVivo | null> {
  const ruta = rutaEspn(p);
  if (!ruta) return null;
  try {
    // Ya se sabe qué partido es: se pide solo ese (pesa 20 veces menos).
    if (id) {
      const uno = await fetch(urlEvento(ruta, id));
      const vivo = uno.ok ? leerEvento(p, [(await uno.json()) as Evento]) : null;
      if (vivo) return vivo;
    }
    const r = await fetch(`https://site.api.espn.com/apis/site/v2/sports/${ruta}/scoreboard?dates=${fechaEspn(p)}`);
    if (!r.ok) return null;
    const j = (await r.json()) as { events?: Evento[] };
    return leerEvento(p, j.events ?? []);
  } catch {
    return null;
  }
}

/** Cuánto falta para las próximas 00:00 de Ecuador: [horas, minutos, segundos]. */
export function faltaParaMedianoche(ahora: number): [number, number, number] {
  const ecuador = ahora - 5 * 3600_000; // la hora de Ecuador como si fuera UTC
  const resto = 86_400_000 - (((ecuador % 86_400_000) + 86_400_000) % 86_400_000);
  const s = Math.ceil(resto / 1000) % 86_400;
  return [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60];
}
