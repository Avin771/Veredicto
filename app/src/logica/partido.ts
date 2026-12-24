// Los datos del partido (goles, tarjetas, estadísticas, alineaciones), leídos del resumen público de ESPN.
// El resumen de ESPN también trae cuotas de casas de apuestas: no se leen ni se muestran nunca.
import { rutaEspn, type EnVivo } from './envivo.ts';
import type { Marcador, Pick } from './picks.ts';

export type Lado = 'local' | 'visita';
export type TipoSuceso = 'gol' | 'amarilla' | 'roja' | 'cambio' | 'penalidad' | 'penal-fallado' | 'canasta' | 'touchdown' | 'gol-de-campo' | 'safety';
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
  /** NBA: puntos, rebotes y asistencias de cada jugador, del que más puntos lleva al que menos. */
  jugadores?: { local: Jugador[]; visita: Jugador[] };
  /** NFL: el mejor de cada equipo en pases, carreras y recepciones. */
  destacados?: { titulo: string; local?: Destacado; visita?: Destacado }[];
}
export interface Destacado {
  nombre: string;
  datos: string;
}
export interface Jugador {
  nombre: string;
  minutos: string;
  puntos: string;
  rebotes: string;
  asistencias: string;
}

interface Persona { athlete?: { id?: string; displayName?: string }; type?: string }
interface Jugada {
  type?: { text?: string; type?: string; penaltyMinutes?: string };
  text?: string;
  scoringPlay?: boolean;
  scoreValue?: number;
  homeScore?: number;
  awayScore?: number;
  shootout?: boolean;
  period?: { number?: number };
  clock?: { displayValue?: string };
  team?: { id?: string };
  participants?: Persona[];
  strength?: { abbreviation?: string };
}
interface PorJugador {
  team?: { id?: string };
  statistics?: { name?: string; keys?: string[]; athletes?: { didNotPlay?: boolean; athlete?: { id?: string; displayName?: string; shortName?: string }; stats?: string[] }[] }[];
}
export interface ResumenEspn {
  keyEvents?: Jugada[];
  plays?: Jugada[];
  scoringPlays?: (Jugada & { scoringType?: { name?: string } })[];
  boxscore?: { teams?: { team?: { id?: string }; statistics?: { name?: string; displayValue?: string }[] }[]; players?: PorJugador[] };
  header?: { competitions?: { competitors?: { id?: string; homeAway?: string; linescores?: { displayValue?: string }[] }[] }[] };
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

const cuarto = (n: number) => (n <= 4 ? `${n}.º` : n === 5 ? 'Prórroga' : `${n - 4}.ª prórroga`);

/** Las canastas del partido, en orden. Son más de cien: la pantalla solo muestra las últimas. */
function sucesosBasquet(r: ResumenEspn, lado: (id?: string) => Lado | null): Suceso[] {
  const nombres = new Map((r.boxscore?.players ?? []).flatMap((t) => (t.statistics?.[0]?.athletes ?? []).map((a) => [a.athlete?.id, a.athlete?.shortName ?? a.athlete?.displayName] as const)));
  const casa = lado(r.header?.competitions?.[0]?.competitors?.find((c) => c.homeAway === 'home')?.id);
  const salida: Suceso[] = [];
  for (const j of r.plays ?? []) {
    if (!j.scoringPlay || j.homeScore === undefined || j.awayScore === undefined) continue;
    const t = j.type?.text ?? '';
    const que = /free throw/i.test(t) ? 'Tiro libre' : j.scoreValue === 3 ? 'Triple' : /dunk/i.test(t) ? 'Mate' : 'Canasta de 2';
    const asistencia = /assists\)/i.test(j.text ?? '') ? nombres.get(j.participants?.[1]?.athlete?.id) : undefined;
    salida.push({
      tipo: 'canasta',
      lado: lado(j.team?.id),
      momento: `${cuarto(j.period?.number ?? 1)} · ${j.clock?.displayValue ?? ''}`,
      titulo: nombres.get(j.participants?.[0]?.athlete?.id) ?? que,
      detalle: [que, asistencia && `Asistencia: ${asistencia}`].filter(Boolean).join(' · '),
      marcador: casa === 'visita' ? { local: j.awayScore, visita: j.homeScore } : { local: j.homeScore, visita: j.awayScore },
    });
  }
  return salida;
}

/** "Zay Flowers 75 Yd pass from Jacoby Brissett (Riley Patterson Kick)" → quién anotó y cómo, en español. */
function anotacion(texto: string, tipo: string): { titulo: string; detalle: string } {
  const extra = /two-point|2pt/i.test(texto) && !/fail|no good/i.test(texto) ? ' · más 2 puntos' : /\([^)]*kick\)/i.test(texto) ? ' · más punto extra' : '';
  const campo = /^(.+?) (\d+) Yd Field Goal/i.exec(texto);
  if (campo) return { titulo: campo[1], detalle: `Gol de campo de ${campo[2]} yardas` };
  const pase = /^(.+?) (\d+) Yd pass from (.+?)(?: \(|$)/i.exec(texto);
  if (pase) return { titulo: pase[1], detalle: `Touchdown · pase de ${pase[2]} yardas de ${pase[3]}${extra}` };
  const carrera = /^(.+?) (\d+) Yd (?:Rush|Run)/i.exec(texto);
  if (carrera) return { titulo: carrera[1], detalle: `Touchdown · carrera de ${carrera[2]} yardas${extra}` };
  const otra = /^(.+?) (\d+) Yd/i.exec(texto);
  if (tipo === 'touchdown') return { titulo: otra?.[1] ?? 'Touchdown', detalle: `Touchdown${otra ? ` · ${otra[2]} yardas` : ''}${extra}` };
  if (tipo === 'safety') return { titulo: 'Safety', detalle: '2 puntos para la defensa' };
  return { titulo: otra?.[1] ?? 'Anotación', detalle: tipo === 'field-goal' ? 'Gol de campo' : 'Anotación' };
}

function sucesosAmericano(r: ResumenEspn, lado: (id?: string) => Lado | null): Suceso[] {
  const casa = lado(r.header?.competitions?.[0]?.competitors?.find((c) => c.homeAway === 'home')?.id);
  return (r.scoringPlays ?? []).map((j) => {
    const t = j.scoringType?.name ?? '';
    const [h, a] = [j.homeScore ?? 0, j.awayScore ?? 0];
    return {
      tipo: t === 'touchdown' ? 'touchdown' : t === 'safety' ? 'safety' : 'gol-de-campo',
      lado: lado(j.team?.id),
      momento: `${cuarto(j.period?.number ?? 1)} · ${j.clock?.displayValue ?? ''}`,
      ...anotacion((j.text ?? '').trim(), t),
      marcador: casa === 'visita' ? { local: a, visita: h } : { local: h, visita: a },
    };
  });
}

function leerDestacados(r: ResumenEspn, lado: (id?: string) => Lado | null): NonNullable<DatosPartido['destacados']> {
  const mejor = (l: Lado, grupo: string, yardas: string, tds: string): Destacado | undefined => {
    const s = r.boxscore?.players?.find((t) => lado(t.team?.id) === l)?.statistics?.find((x) => x.name === grupo);
    const [y, td] = [s?.keys?.indexOf(yardas) ?? -1, s?.keys?.indexOf(tds) ?? -1];
    const a = [...(s?.athletes ?? [])].filter((x) => x.stats?.length).sort((p, q) => Number(q.stats![y]) - Number(p.stats![y]))[0];
    if (!a?.athlete?.displayName || y < 0) return undefined;
    const n = Number(a.stats![td] ?? 0) || 0;
    return { nombre: a.athlete.displayName, datos: `${a.stats![y]} yardas${n ? ` · ${n} TD` : ''}` };
  };
  const filas: [string, string, string, string][] = [
    ['Pases', 'passing', 'passingYards', 'passingTouchdowns'], ['Carreras', 'rushing', 'rushingYards', 'rushingTouchdowns'], ['Recepciones', 'receiving', 'receivingYards', 'receivingTouchdowns'],
  ];
  return filas.map(([titulo, ...x]) => ({ titulo, local: mejor('local', ...x), visita: mejor('visita', ...x) })).filter((f) => f.local || f.visita);
}

function leerJugadores(r: ResumenEspn, l: Lado, lado: (id?: string) => Lado | null): Jugador[] {
  const s = r.boxscore?.players?.find((t) => lado(t.team?.id) === l)?.statistics?.[0];
  const claves = s?.keys ?? [];
  return (s?.athletes ?? [])
    .filter((a) => !a.didNotPlay && a.stats?.length && a.athlete?.displayName)
    .map((a) => {
      const de = (k: string) => a.stats![claves.indexOf(k)] ?? '0';
      return { nombre: a.athlete!.shortName ?? a.athlete!.displayName!, minutos: de('minutes'), puntos: de('points'), rebotes: de('rebounds'), asistencias: de('assists') };
    })
    .sort((a, b) => Number(b.puntos) - Number(a.puntos) || Number(b.minutos) - Number(a.minutos));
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

const BASQUET: [string, string][] = [
  ['fieldGoalsMade-fieldGoalsAttempted', 'Tiros de campo'], ['fieldGoalPct', 'Acierto en tiros %'], ['threePointFieldGoalsMade-threePointFieldGoalsAttempted', 'Triples'], ['freeThrowsMade-freeThrowsAttempted', 'Tiros libres'],
  ['totalRebounds', 'Rebotes'], ['offensiveRebounds', 'Rebotes en ataque'], ['assists', 'Asistencias'], ['steals', 'Robos'], ['blocks', 'Tapones'], ['totalTurnovers', 'Pérdidas de balón'],
  ['pointsInPaint', 'Puntos en la pintura'], ['fastBreakPoints', 'Puntos de contraataque'], ['fouls', 'Faltas'], ['largestLead', 'Mayor ventaja'],
];

const AMERICANO: [string, string][] = [
  ['totalYards', 'Yardas totales'], ['netPassingYards', 'Yardas por pase'], ['rushingYards', 'Yardas por carrera'], ['completionAttempts', 'Pases completados'], ['firstDowns', 'Primeros intentos'],
  ['thirdDownEff', 'Terceros intentos logrados'], ['redZoneAttempts', 'Touchdowns en zona roja'], ['turnovers', 'Pérdidas de balón'], ['sacksYardsLost', 'Capturas sufridas'], ['totalPenaltiesYards', 'Castigos'], ['possessionTime', 'Tiempo con el balón'],
];
const DE_TANTOS = ['completionAttempts', 'thirdDownEff', 'redZoneAttempts'];

/** NFL: "2-12" es 2 de 12; en capturas y castigos solo interesa el primer número; "28:33" son minutos. */
function valorAmericano(clave: string, v?: string): { texto: string; n: number } | null {
  const m = /^(\d+)(?:([-/:])(\d+))?$/.exec(v ?? '');
  if (!m) return null;
  if (m[2] === ':') return { texto: v!, n: Number(m[1]) * 60 + Number(m[3]) };
  return { texto: DE_TANTOS.includes(clave) && m[3] ? `${m[1]} de ${m[3]}` : m[1], n: Number(m[1]) };
}

function leerEstadisticas(r: ResumenEspn, deporte: Pick['deporte'], lado: (id?: string) => Lado | null): Estadistica[] {
  const de = (l: Lado) => new Map((r.boxscore?.teams?.find((t) => lado(t.team?.id) === l)?.statistics ?? []).map((s) => [s.name, s.displayValue ?? '']));
  const [a, b] = [de('local'), de('visita')];
  const salida: Estadistica[] = [];
  if (deporte === 'americano') {
    for (const [clave, nombre] of AMERICANO) {
      const [x, y] = [valorAmericano(clave, a.get(clave)), valorAmericano(clave, b.get(clave))];
      if (x && y) salida.push({ nombre, local: x.texto, visita: y.texto, parte: x.n + y.n ? x.n / (x.n + y.n) : 0.5 });
    }
    return salida;
  }
  for (const [clave, titulo] of deporte === 'hockey' ? HOCKEY : deporte === 'basquet' ? BASQUET : FUTBOL) {
    // En básquet, "25-46": 25 aciertos de 46 intentos.
    if (clave.includes('Made-')) {
      const [x, y] = [a.get(clave), b.get(clave)].map((v) => /^(\d+)-(\d+)$/.exec(v ?? ''));
      if (!x || !y) continue;
      const suma = Number(x[1]) + Number(y[1]);
      salida.push({ nombre: titulo, local: `${x[1]} de ${x[2]}`, visita: `${y[1]} de ${y[2]}`, parte: suma ? Number(x[1]) / suma : 0.5 });
      continue;
    }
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
  const basquet = p.deporte === 'basquet';
  const americano = p.deporte === 'americano';
  const cs = r.header?.competitions?.[0]?.competitors ?? [];
  const lineas = (l: Lado) => (cs.find((c) => lado(c.id) === l)?.linescores ?? []).map((x) => x.displayValue ?? '0');
  const [pl, pv] = [lineas('local'), lineas('visita')];
  const nombrePeriodo = (i: number) => (basquet || americano ? (i < 4 ? `C${i + 1}` : i === 4 ? 'PR' : `PR${i - 3}`) : hockey ? (i < 3 ? `P${i + 1}` : i === 3 ? 'PR' : 'PEN') : i < 2 ? `${i + 1}T` : i < 4 ? `PR${i - 1}` : 'PEN');
  const equipo = (l: Lado): Alineacion => {
    const x = r.rosters?.find((t) => lado(t.team?.id) === l);
    return {
      ...(x?.formation ? { formacion: x.formation } : {}),
      titulares: (x?.roster ?? []).filter((j) => j.starter && j.athlete?.displayName).map((j) => ({ numero: j.jersey ?? '', nombre: j.athlete!.displayName! })),
    };
  };
  const alineaciones = p.deporte !== 'futbol' ? null : { local: equipo('local'), visita: equipo('visita') };
  return {
    sucesos: americano ? sucesosAmericano(r, lado) : basquet ? sucesosBasquet(r, lado) : hockey ? sucesosHockey(r, lado) : sucesosFutbol(r, lado),
    estadisticas: leerEstadisticas(r, p.deporte, lado),
    periodos: pl.length && pl.length === pv.length ? pl.map((v, i) => ({ nombre: nombrePeriodo(i), local: v, visita: pv[i] })) : [],
    alineaciones: alineaciones && alineaciones.local.titulares.length && alineaciones.visita.titulares.length ? alineaciones : null,
    ...(basquet ? { jugadores: { local: leerJugadores(r, 'local', lado), visita: leerJugadores(r, 'visita', lado) } } : {}),
    ...(americano ? { destacados: leerDestacados(r, lado) } : {}),
    ...(r.gameInfo?.venue?.fullName ? { estadio: r.gameInfo.venue.fullName } : {}),
  };
}

/** Los datos del partido (fútbol, NHL, NBA y NFL). null si no hay conexión o aún no empieza. */
export async function buscarDatos(p: Pick, vivo: EnVivo): Promise<DatosPartido | null> {
  if (vivo.fase === 'antes' || !vivo.id) return null;
  try {
    const res = await fetch(`https://site.api.espn.com/apis/site/v2/sports/${rutaEspn(p)}/summary?event=${vivo.id}`);
    return res.ok ? leerPartido(p, vivo.idLocal, (await res.json()) as ResumenEspn) : null;
  } catch {
    return null;
  }
}

/** Texto del botón de la tarjeta según el momento del partido. */
export function textoBoton(p: Pick, vivo: EnVivo | null): string {
  if (p.estado === 'acertado' || p.estado === 'fallado') return 'Ver resumen';
  if (p.estado !== 'pendiente' || !vivo || vivo.suspendido || vivo.fase === 'antes') return 'Ver por qué';
  return vivo.fase === 'jugando' ? 'Ver partido en vivo' : 'Ver resumen';
}
