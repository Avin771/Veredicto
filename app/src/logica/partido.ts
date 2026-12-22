// Los datos del partido (goles, tarjetas, estadísticas, alineaciones), leídos del resumen público de ESPN.
// El resumen de ESPN también trae cuotas de casas de apuestas: no se leen ni se muestran nunca.
import { buscarEnVivo, rutaEspn, type EnVivo } from './envivo.ts';
import type { Marcador, Pick } from './picks.ts';

export type Lado = 'local' | 'visita';
export type TipoSuceso = 'gol' | 'amarilla' | 'roja' | 'cambio' | 'penalidad' | 'penal-fallado';
export interface Suceso {
  tipo: TipoSuceso;
  lado: Lado | null;
  /** "29'" en fútbol, "2.º · 7:31" en hockey. */
  momento: string;
  titulo: string;
  detalle?: string;
  /** Cómo quedó el partido después de un gol. */
  marcador?: Marcador;
}
export interface Estadistica {
  nombre: string;
  local: string;
  visita: string;
  /** Parte de la barra que le toca al local (0..1). */
  parte: number;
}
export interface Alineacion {
  formacion?: string;
  titulares: { numero: string; nombre: string }[];
}
export interface DatosPartido {
  sucesos: Suceso[];
  estadisticas: Estadistica[];
  periodos: { nombre: string; local: string; visita: string }[];
  alineaciones: { local: Alineacion; visita: Alineacion } | null;
  estadio?: string;
}

interface Persona { athlete?: { displayName?: string }; type?: string }
interface Jugada {
  type?: { text?: string; type?: string; penaltyMinutes?: string };
  text?: string;
  scoringPlay?: boolean;
  shootout?: boolean;
  period?: { number?: number };
  clock?: { displayValue?: string };
  team?: { id?: string };
  participants?: Persona[];
  strength?: { abbreviation?: string };
}
export interface ResumenEspn {
  keyEvents?: Jugada[];
  plays?: Jugada[];
  boxscore?: { teams?: { team?: { id?: string }; statistics?: { name?: string; displayValue?: string }[] }[] };
  header?: { competitions?: { competitors?: { id?: string; linescores?: { displayValue?: string }[] }[] }[] };
  rosters?: { team?: { id?: string }; formation?: string; roster?: { starter?: boolean; jersey?: string; athlete?: { displayName?: string } }[] }[];
  gameInfo?: { venue?: { fullName?: string } };
}

const nombre = (j: Jugada, i: number) => j.participants?.[i]?.athlete?.displayName;

const COMO_FUE: Record<string, string> = {
  'goal---header': 'De cabeza',
  'goal---free-kick': 'De tiro libre',
  'goal---volley': 'De volea',
  'penalty---scored': 'De penal',
  'own-goal': 'En propia puerta',
};

const PENALIDADES: [RegExp, string][] = [
  [/high.?sticking/i, 'palo alto'], [/holding the stick/i, 'sujetar el palo'], [/holding/i, 'sujetar'], [/tripping/i, 'zancadilla'],
  [/interference/i, 'interferencia'], [/roughing/i, 'rudeza'], [/slashing/i, 'golpe con el palo'], [/hooking/i, 'enganchar con el palo'],
  [/cross.?checking/i, 'carga con el palo'], [/boarding/i, 'carga contra la valla'], [/fighting/i, 'pelea'], [/too many men/i, 'demasiados jugadores en el hielo'],
  [/delay/i, 'demorar el juego'], [/game misconduct/i, 'expulsión'], [/misconduct/i, 'mala conducta'], [/unsportsmanlike/i, 'conducta antideportiva'],
  [/embellishment/i, 'fingir una falta'], [/closing hand/i, 'cerrar la mano sobre el disco'], [/elbowing/i, 'codazo'], [/charging/i, 'carga'], [/kneeing/i, 'rodillazo'],
  [/spearing|butt/i, 'golpe con la punta del palo'], [/check.*head/i, 'golpe a la cabeza'],
];

function sucesosFutbol(r: ResumenEspn, lado: (id?: string) => Lado | null): Suceso[] {
  const m = { local: 0, visita: 0 };
  const salida: Suceso[] = [];
  for (const j of r.keyEvents ?? []) {
    const t = j.type?.type ?? '';
    const base = { lado: lado(j.team?.id), momento: j.clock?.displayValue || '' };
    const quien = nombre(j, 0);
    if (j.shootout) {
      // Tanda de penales: no cuenta en el marcador del partido.
      salida.push({ ...base, momento: 'Tanda', tipo: j.scoringPlay ? 'gol' : 'penal-fallado', titulo: quien ?? 'Penal', detalle: j.scoringPlay ? 'Penal convertido' : 'Penal fallado' });
    } else if (j.scoringPlay) {
      if (base.lado) m[base.lado] += 1;
      const asistencia = /assisted by/i.test(j.text ?? '') ? nombre(j, 1) : undefined;
      const detalle = [COMO_FUE[t], asistencia && `Asistencia: ${asistencia}`].filter(Boolean).join(' · ');
      salida.push({ ...base, tipo: 'gol', titulo: quien ?? 'Gol', ...(detalle ? { detalle } : {}), marcador: { ...m } });
    } else if (t === 'yellow-card') {
      salida.push({ ...base, tipo: 'amarilla', titulo: quien ?? 'Tarjeta amarilla' });
    } else if (/red-card/.test(t)) {
      salida.push({ ...base, tipo: 'roja', titulo: quien ?? 'Tarjeta roja', detalle: 'Expulsión' });
    } else if (t === 'substitution') {
      salida.push({ ...base, tipo: 'cambio', titulo: quien ? `Entra ${quien}` : 'Cambio', ...(nombre(j, 1) ? { detalle: `Sale ${nombre(j, 1)}` } : {}) });
    } else if (/^penalty---/.test(t)) {
      salida.push({ ...base, tipo: 'penal-fallado', titulo: quien ?? 'Penal', detalle: t.endsWith('saved') ? 'Penal atajado' : 'Penal fallado' });
    }
  }
  return salida;
}

const periodoHockey = (n: number) => (n <= 3 ? `${n}.º` : n === 4 ? 'Prórroga' : 'Penales');

function sucesosHockey(r: ResumenEspn, lado: (id?: string) => Lado | null): Suceso[] {
  const m = { local: 0, visita: 0 };
  const salida: Suceso[] = [];
  for (const j of r.plays ?? []) {
    const n = j.period?.number ?? 1;
    const base = { lado: lado(j.team?.id), momento: n >= 5 ? 'Penales' : `${periodoHockey(n)} · ${j.clock?.displayValue ?? ''}` };
    if (j.scoringPlay) {
      const de = (tipo: string) => (j.participants ?? []).filter((p) => p.type === tipo).map((p) => p.athlete?.displayName).filter(Boolean) as string[];
      if (n < 5 && base.lado) m[base.lado] += 1;
      const fuerza = j.strength?.abbreviation === 'power-play' ? 'Con un jugador más' : j.strength?.abbreviation === 'short-handed' ? 'Con un jugador menos' : '';
      const asist = de('assister');
      const detalle = [fuerza, asist.length && `Asistencia${asist.length > 1 ? 's' : ''}: ${asist.join(', ')}`].filter(Boolean).join(' · ');
      salida.push({ ...base, tipo: 'gol', titulo: de('scorer')[0] ?? nombre(j, 0) ?? 'Gol', ...(detalle ? { detalle } : {}), ...(n < 5 ? { marcador: { ...m } } : {}) });
    } else if (j.type?.penaltyMinutes) {
      const t = j.type.text ?? '';
      const motivo = PENALIDADES.find(([re]) => re.test(t))?.[1];
      const detalle = [`${j.type.penaltyMinutes} min`, motivo].filter(Boolean).join(' · ');
      salida.push({ ...base, tipo: 'penalidad', titulo: nombre(j, 0) ?? 'Penalidad al equipo', detalle });
    }
  }
  return salida;
}

// [nombre en ESPN, nombre en la app]. Las que terminan en "%" se muestran como porcentaje.
const FUTBOL: [string, string][] = [
  ['possessionPct', 'Posesión %'], ['totalShots', 'Tiros'], ['shotsOnTarget', 'Tiros al arco'], ['blockedShots', 'Tiros bloqueados'], ['wonCorners', 'Córners'],
  ['foulsCommitted', 'Faltas'], ['yellowCards', 'Amarillas'], ['redCards', 'Rojas'], ['offsides', 'Fueras de juego'], ['saves', 'Atajadas'], ['accuratePasses', 'Pases acertados'], ['totalTackles', 'Entradas'],
];
const HOCKEY: [string, string][] = [
  ['shotsTotal', 'Tiros al arco'], ['powerPlay', 'Goles con un jugador más'], ['hits', 'Golpes (hits)'], ['blockedShots', 'Tiros bloqueados'], ['faceoffPercent', 'Saques ganados %'],
  ['takeaways', 'Robos de disco'], ['giveaways', 'Pérdidas de disco'], ['penalties', 'Penalidades'], ['penaltyMinutes', 'Minutos de penalidad'],
];

function leerEstadisticas(r: ResumenEspn, hockey: boolean, lado: (id?: string) => Lado | null): Estadistica[] {
  const de = (l: Lado) => new Map((r.boxscore?.teams?.find((t) => lado(t.team?.id) === l)?.statistics ?? []).map((s) => [s.name, s.displayValue ?? '']));
  const [a, b] = [de('local'), de('visita')];
  const salida: Estadistica[] = [];
  for (const [clave, titulo] of hockey ? HOCKEY : FUTBOL) {
    // En hockey, "2 de 5": goles y oportunidades con un jugador más.
    const pp = clave === 'powerPlay';
    const [x, y] = pp ? [a.get('powerPlayGoals'), b.get('powerPlayGoals')] : [a.get(clave), b.get(clave)];
    if (!x || !y || !Number.isFinite(Number(x)) || !Number.isFinite(Number(y))) continue;
    const pct = titulo.endsWith(' %');
    const texto = (v: string, m: Map<string | undefined, string>) => (pp ? `${v} de ${m.get('powerPlayOpportunities') ?? '0'}` : pct ? `${Math.round(Number(v))}%` : v);
    const suma = Number(x) + Number(y);
    salida.push({ nombre: titulo.replace(/ %$/, ''), local: texto(x, a), visita: texto(y, b), parte: suma ? Number(x) / suma : 0.5 });
  }
  return salida;
}

/** Traduce el resumen de ESPN. "idLocal" es el equipo que es local en el pick (ESPN a veces los tiene al revés). */
export function leerPartido(p: Pick, idLocal: string | undefined, r: ResumenEspn): DatosPartido {
  const lado = (id?: string): Lado | null => (!id || !idLocal ? null : id === idLocal ? 'local' : 'visita');
  const hockey = p.deporte === 'hockey';
  const cs = r.header?.competitions?.[0]?.competitors ?? [];
  const lineas = (l: Lado) => (cs.find((c) => lado(c.id) === l)?.linescores ?? []).map((x) => x.displayValue ?? '0');
  const [pl, pv] = [lineas('local'), lineas('visita')];
  const nombrePeriodo = (i: number) => (hockey ? (i < 3 ? `P${i + 1}` : i === 3 ? 'PR' : 'PEN') : i < 2 ? `${i + 1}T` : i < 4 ? `PR${i - 1}` : 'PEN');
  const equipo = (l: Lado): Alineacion => {
    const x = r.rosters?.find((t) => lado(t.team?.id) === l);
    return {
      ...(x?.formation ? { formacion: x.formation } : {}),
      titulares: (x?.roster ?? []).filter((j) => j.starter && j.athlete?.displayName).map((j) => ({ numero: j.jersey ?? '', nombre: j.athlete!.displayName! })),
    };
  };
  const alineaciones = hockey ? null : { local: equipo('local'), visita: equipo('visita') };
  return {
    sucesos: hockey ? sucesosHockey(r, lado) : sucesosFutbol(r, lado),
    estadisticas: leerEstadisticas(r, hockey, lado),
    periodos: pl.length && pl.length === pv.length ? pl.map((v, i) => ({ nombre: nombrePeriodo(i), local: v, visita: pv[i] })) : [],
    alineaciones: alineaciones && alineaciones.local.titulares.length && alineaciones.visita.titulares.length ? alineaciones : null,
    ...(r.gameInfo?.venue?.fullName ? { estadio: r.gameInfo.venue.fullName } : {}),
  };
}

/** Marcador y datos del partido de un pick (fútbol y NHL). null si ESPN no lo tiene o no hay conexión. */
export async function buscarPartido(p: Pick): Promise<{ vivo: EnVivo; datos: DatosPartido | null } | null> {
  const vivo = await buscarEnVivo(p);
  if (!vivo) return null;
  if (vivo.fase === 'antes' || !vivo.id || p.deporte === 'basquet') return { vivo, datos: null };
  try {
    const res = await fetch(`https://site.api.espn.com/apis/site/v2/sports/${rutaEspn(p)}/summary?event=${vivo.id}`);
    return { vivo, datos: res.ok ? leerPartido(p, vivo.idLocal, (await res.json()) as ResumenEspn) : null };
  } catch {
    return { vivo, datos: null };
  }
}

/** Texto del botón de la tarjeta según el momento del partido. */
export function textoBoton(p: Pick, vivo: EnVivo | null): string {
  if (p.estado === 'acertado' || p.estado === 'fallado') return 'Ver resumen';
  if (p.estado !== 'pendiente' || !vivo || vivo.suspendido || vivo.fase === 'antes') return 'Ver por qué';
  return vivo.fase === 'jugando' ? 'Ver partido en vivo' : 'Ver resumen';
}
