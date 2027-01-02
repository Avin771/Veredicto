// Forma del archivo de picks y cómo se lee de forma segura.
// Si un pick viene mal escrito, se ignora ese pick y la app sigue funcionando.

import type { Combinada, Seleccion } from './combinada.ts';

export type Deporte = 'futbol' | 'basquet' | 'hockey' | 'americano';
export type Tipo = 'gratis' | 'premium';
export type Estado = 'pendiente' | 'acertado' | 'fallado' | 'anulado';

export interface Pick {
  id: string;
  inicio: string; // "AAAA-MM-DDTHH:MM", hora de Ecuador
  deporte: Deporte;
  competicion: string;
  partido: string;
  lugar?: string;
  pick: string;
  tipo: Tipo;
  /** En una combinada no se publica: llega como null y aquí queda en 0 (nunca se muestra). */
  probabilidad: number;
  /** Opcional: lo que dice el mercado, en %. */
  probabilidadMercado?: number;
  /** Opcional: lo que esperamos que pase, por ejemplo { valor: "10.5", texto: "Córners esperados" }. */
  esperado?: { valor: string; texto: string };
  cuotaVista: number;
  cuotaMinima: number;
  porQue: string[];
  aTenerEnCuenta: string[];
  estado: Estado;
  resultado?: string;
  /** Goles (o puntos) de cada equipo al terminar, en el orden del partido: local y visitante. */
  marcador?: Marcador;
  /** Si el pick es de córners, remates o tarjetas: cuántos hubo (del equipo del pick, o de los dos). */
  conteo?: number;
  // ---- Datos nuevos del JSON diario (desde el 21/12). Todos opcionales: si falta uno, esa parte no se muestra. ----
  local?: string;
  visita?: string;
  /** Iniciales para los círculos de cada equipo: { local: "FLA", visita: "STL" }. */
  siglas?: { local: string; visita: string };
  /** Liga en ESPN (para resultados en vivo): "eng.1", "nhl"… */
  ligaEspn?: string;
  /** Cómo se decide el pick: sirve para "Cómo se decidió" y para Rendimiento por mercado. */
  regla?: Regla;
  porQueVisual?: { numero: string; etiqueta: string; texto: string }[];
  /** Goles de los últimos partidos de un equipo y qué se cuenta: "terminaron con 6 goles o más". */
  ultimos?: { de: string; goles: number[]; texto: string };
  /** Últimos 5 de cada equipo, con G, E o P: "GGPPG". */
  forma?: { local?: string; visita?: string };
  /** Varios picks en uno: se acierta solo si se cumplen todos. */
  combinada?: Combinada;
  /** Etapa de prueba: sigue en el archivo, pero la app no lo muestra ni lo cuenta en el Historial. */
  ocultoEnHistorial?: boolean;
}

export interface Regla {
  tipo: 'total_goles' | 'ganador' | 'otro' | string;
  linea?: number;
  lado?: 'mas' | 'menos' | string;
  equipo?: 'local' | 'visita' | string;
  incluye_prorroga?: boolean;
}

const esObjeto = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const texto = (v: unknown) => (typeof v === 'string' && v.trim() ? v : undefined);

function leerNuevos(o: Record<string, unknown>): Partial<Pick> {
  const r: Partial<Pick> = {};
  if (texto(o.local)) r.local = o.local as string;
  if (texto(o.visita)) r.visita = o.visita as string;
  if (esObjeto(o.siglas) && texto(o.siglas.local) && texto(o.siglas.visita)) r.siglas = { local: String(o.siglas.local).slice(0, 4), visita: String(o.siglas.visita).slice(0, 4) };
  if (typeof o.conteo === 'number' && Number.isInteger(o.conteo) && o.conteo >= 0) r.conteo = o.conteo;
  if (texto(o.ligaEspn)) r.ligaEspn = o.ligaEspn as string;
  if (esObjeto(o.regla) && texto(o.regla.tipo)) {
    const g = o.regla;
    r.regla = {
      tipo: g.tipo as string,
      ...(typeof g.linea === 'number' ? { linea: g.linea } : {}),
      ...(texto(g.lado) ? { lado: g.lado as string } : {}),
      ...(texto(g.equipo) ? { equipo: g.equipo as string } : {}),
      ...(typeof g.incluye_prorroga === 'boolean' ? { incluye_prorroga: g.incluye_prorroga } : {}),
    };
  }
  if (Array.isArray(o.porQueVisual)) {
    const b = o.porQueVisual.filter((x): x is Record<string, unknown> => esObjeto(x) && !!texto(x.numero) && !!texto(x.texto));
    if (b.length) r.porQueVisual = b.map((x) => ({ numero: String(x.numero), etiqueta: String(x.etiqueta ?? ''), texto: String(x.texto) }));
  }
  if (esObjeto(o.ultimos) && Array.isArray(o.ultimos.goles) && o.ultimos.goles.every((n) => typeof n === 'number') && o.ultimos.goles.length) {
    r.ultimos = { de: String(o.ultimos.de ?? ''), goles: o.ultimos.goles as number[], texto: String(o.ultimos.texto ?? '') };
  }
  if (esObjeto(o.forma)) {
    const f = (v: unknown) => (typeof v === 'string' && /^[GEP]{1,10}$/.test(v) ? v : undefined);
    const l = f(o.forma.local), v = f(o.forma.visita);
    // Sin "undefined" adentro: Firebase no los acepta.
    if (l || v) r.forma = { ...(l ? { local: l } : {}), ...(v ? { visita: v } : {}) };
  }
  const c = leerCombinada(o.combinada);
  if (c) r.combinada = c;
  return r;
}

/** La combinada, o undefined si le falta algo (entonces el pick entero se ignora, porque tampoco trae probabilidad). */
function leerCombinada(v: unknown): Combinada | undefined {
  if (!esObjeto(v) || !Array.isArray(v.selecciones) || v.selecciones.length < 2) return undefined;
  const selecciones: Seleccion[] = [];
  for (const s of v.selecciones) {
    // Cada selección se lee con el mismo lector de un pick suelto.
    const p = esObjeto(s) ? leerPick({ ...s, combinada: undefined, id: 'x', tipo: 'premium', probabilidad: 1, cuotaVista: 1, cuotaMinima: 1, porQue: [], estado: s.estado ?? 'pendiente' }) : null;
    if (!p) return undefined;
    const { inicio, deporte, competicion, partido, pick, local, visita, siglas, ligaEspn, regla, estado, marcador, conteo } = p;
    const todo = { inicio, deporte, competicion, partido, pick, local, visita, siglas, ligaEspn, regla, estado, marcador, conteo, cuota: esNumero((s as Record<string, unknown>).cuota) ? ((s as Record<string, unknown>).cuota as number) : undefined };
    // Sin "undefined" adentro: Firebase no los acepta.
    selecciones.push(Object.fromEntries(Object.entries(todo).filter(([, x]) => x !== undefined)) as unknown as Seleccion);
  }
  return { titulo: texto(v.titulo) ?? 'Combinada', nota: texto(v.nota) ?? `Tienen que cumplirse los ${selecciones.length} picks`, selecciones };
}

export interface Marcador {
  local: number;
  visita: number;
}

function leerMarcador(v: unknown): Marcador | undefined {
  if (typeof v !== 'object' || v === null) return undefined;
  const o = v as Record<string, unknown>;
  const bien = (n: unknown) => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n < 1000;
  return bien(o.local) && bien(o.visita) ? { local: o.local as number, visita: o.visita as number } : undefined;
}

/** "Rayo Vallecano vs Málaga" → ["Rayo Vallecano", "Málaga"]. */
export function equipos(partido: string): [string, string] {
  const [a, ...resto] = partido.split(/\s+vs\.?\s+/i);
  return [a.trim(), resto.join(' vs ').trim()];
}

/** El texto corto del resultado: "Terminó 3-1", y en mercados de goles, "Terminó 3-1 · 4 goles". */
export function textoDelMarcador(pick: string, m: Marcador): string {
  const base = `Terminó ${m.local}-${m.visita}`;
  return /goles/i.test(pick) ? `${base} · ${m.local + m.visita} goles` : base;
}

/** Datos de un día que llegan de Firebase además de los picks. */
export interface ExtrasDelDia {
  /** Cuántos Premium hay ese día, aunque la persona no los pueda ver. */
  premiumCantidad: number;
  /** Ese día tuvo picks retirados de la etapa de prueba. */
  conOcultos: boolean;
}

export interface ArchivoPicks {
  /** Solo cuando los datos vienen de Firebase. */
  extras?: Record<string, ExtrasDelDia>;
  actualizado: string;
  premiumDesbloqueado: boolean;
  picks: Pick[];
  /** Primer día que muestra el Historial (los anteriores siguen en el archivo, solo no se ven). */
  historialDesde?: string;
  /** Días cuyos picks de básquet se publican en la mañana, cuando salen las líneas de jugadores. */
  basquetEnLaManana: string[];
}

const esTexto = (v: unknown): v is string => typeof v === 'string' && v.trim() !== '';
const esNumero = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const esFecha = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
const esListaTextos = (v: unknown): v is string[] => Array.isArray(v) && v.every(esTexto);

function leerEsperado(v: unknown): Pick['esperado'] {
  if (typeof v !== 'object' || v === null) return undefined;
  const o = v as Record<string, unknown>;
  return esTexto(o.valor) && esTexto(o.texto) ? { valor: o.valor, texto: o.texto } : undefined;
}

export function leerPick(p: unknown): Pick | null {
  if (typeof p !== 'object' || p === null) return null;
  const o = p as Record<string, unknown>;
  const nuevos = leerNuevos(o);
  if (
    !esTexto(o.id) ||
    !esTexto(o.inicio) || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(o.inicio) ||
    (o.deporte !== 'futbol' && o.deporte !== 'basquet' && o.deporte !== 'hockey' && o.deporte !== 'americano') ||
    !esTexto(o.competicion) || !esTexto(o.partido) || !esTexto(o.pick) ||
    (o.tipo !== 'gratis' && o.tipo !== 'premium') ||
    (!esNumero(o.probabilidad) && !nuevos.combinada) ||
    !esNumero(o.cuotaVista) || !esNumero(o.cuotaMinima) ||
    !esListaTextos(o.porQue) ||
    (o.estado !== 'pendiente' && o.estado !== 'acertado' && o.estado !== 'fallado' && o.estado !== 'anulado')
  ) {
    return null;
  }
  return {
    id: o.id,
    inicio: o.inicio,
    deporte: o.deporte,
    competicion: o.competicion,
    partido: o.partido,
    lugar: esTexto(o.lugar) ? o.lugar : undefined,
    pick: o.pick,
    tipo: o.tipo,
    probabilidad: esNumero(o.probabilidad) ? o.probabilidad : 0,
    probabilidadMercado: esNumero(o.probabilidadMercado) ? o.probabilidadMercado : undefined,
    esperado: leerEsperado(o.esperado),
    cuotaVista: o.cuotaVista,
    cuotaMinima: o.cuotaMinima,
    porQue: o.porQue,
    aTenerEnCuenta: esListaTextos(o.aTenerEnCuenta) ? o.aTenerEnCuenta : [],
    estado: o.estado,
    resultado: esTexto(o.resultado) ? o.resultado : undefined,
    marcador: leerMarcador(o.marcador),
    ocultoEnHistorial: o.ocultoEnHistorial === true ? true : undefined,
    ...nuevos,
  };
}

/** Convierte el texto del archivo en datos. Devuelve null si el archivo entero no sirve. */
export function leerArchivo(texto: string): ArchivoPicks | null {
  let crudo: unknown;
  try {
    crudo = JSON.parse(texto);
  } catch {
    return null;
  }
  if (typeof crudo !== 'object' || crudo === null) return null;
  const o = crudo as Record<string, unknown>;
  if (!Array.isArray(o.picks)) return null;
  return {
    actualizado: esTexto(o.actualizado) ? o.actualizado : '',
    premiumDesbloqueado: o.premiumDesbloqueado === true,
    historialDesde: esFecha(o.historialDesde) ? o.historialDesde : undefined,
    basquetEnLaManana: Array.isArray(o.basquetEnLaManana) ? o.basquetEnLaManana.filter(esFecha) : [],
    picks: o.picks.map(leerPick).filter((p): p is Pick => p !== null),
  };
}

/** Ordena por hora de inicio. */
const porHora = (a: Pick, b: Pick) => a.inicio.localeCompare(b.inicio);

/** Picks de un día (solo los ya visibles: nunca muestra días futuros). */
export function picksDelDia(picks: Pick[], dia: string): Pick[] {
  return picks.filter((p) => p.inicio.slice(0, 10) === dia).sort(porHora);
}

/** Primero la combinada (no lleva probabilidad) y luego del más probable al menos probable. Si empatan, queda el orden del archivo. */
export const porProbabilidad = (a: Pick, b: Pick) => Number(Boolean(b.combinada)) - Number(Boolean(a.combinada)) || b.probabilidad - a.probabilidad;

/** Todos los picks gratis de hoy, separados por deporte. Lo normal es uno de cada uno. */
export function gratisDeHoy(picks: Pick[], hoy: string): Record<Deporte, Pick[]> {
  const delDia = picks
    .filter((p) => !p.ocultoEnHistorial && p.inicio.slice(0, 10) === hoy && p.tipo === 'gratis')
    .sort(porProbabilidad);
  return {
    futbol: delDia.filter((p) => p.deporte === 'futbol'),
    basquet: delDia.filter((p) => p.deporte === 'basquet'),
    hockey: delDia.filter((p) => p.deporte === 'hockey'),
    americano: delDia.filter((p) => p.deporte === 'americano'),
  };
}

/**
 * Los Premium de hoy, del más probable al menos probable.
 * El primero es "el más probable del día". Si dos empatan, va primero el que está antes en el archivo.
 */
export function premiumDeHoy(picks: Pick[], hoy: string): Pick[] {
  return picks
    .filter((p) => !p.ocultoEnHistorial && p.inicio.slice(0, 10) === hoy && p.tipo === 'premium')
    .sort(porProbabilidad)
    .slice(0, 4);
}

/** Texto del banner de Hoy. Si todos son de un deporte, lo dice: "2 picks de fútbol hoy, …". */
export function textoBannerPremium(premium: Pick[]): string {
  const cuantos = premium.length === 1 ? '1 pick' : `${premium.length} picks`;
  const deporte = premium.every((p) => p.deporte === 'futbol')
    ? ' de fútbol hoy'
    : premium.every((p) => p.deporte === 'basquet')
      ? ' de básquet hoy'
      : premium.every((p) => p.deporte === 'hockey')
        ? ' de NHL hoy'
        : premium.every((p) => p.deporte === 'americano')
          ? ' de NFL hoy'
          : '';
  return premium.length === 1 ? `${cuantos}${deporte}` : `${cuantos}${deporte}, de mayor a menor probabilidad`;
}

/** Los picks que muestra el Historial: desde historialDesde, si el archivo lo indica, y sin los ocultos. */
export function picksDelHistorial(archivo: ArchivoPicks): Pick[] {
  const desde = archivo.historialDesde;
  return archivo.picks.filter((p) => !p.ocultoEnHistorial && (!desde || p.inicio.slice(0, 10) >= desde));
}

/** ¿Ese día tuvo picks retirados? Entonces el Historial no muestra "N de M". */
export function diaConOcultos(archivo: ArchivoPicks, dia: string): boolean {
  return archivo.extras?.[dia]?.conOcultos === true || archivo.picks.some((p) => p.ocultoEnHistorial && p.inicio.startsWith(dia));
}

/** Cuántos Premium hay ese día, aunque la persona no los vea (para el candado). */
export function premiumDelDiaCantidad(archivo: ArchivoPicks, dia: string): number {
  return archivo.extras?.[dia]?.premiumCantidad ?? 0;
}

/** ¿Los picks de básquet de ese día se publican en la mañana? */
export function basquetEnLaManana(archivo: ArchivoPicks, dia: string): boolean {
  return archivo.basquetEnLaManana.includes(dia);
}

/** ¿La cuota que se vio está por debajo de la mínima? Entonces no conviene. */
export function cuotaBajoMinima(p: Pick): boolean {
  return p.cuotaVista < p.cuotaMinima;
}

export interface Resumen {
  acertados: number;
  fallados: number;
  pendientes: number;
  anulados: number;
  /** Porcentaje de acierto entre acertados y fallados (null si aún no hay ninguno). */
  porcentaje: number | null;
}

/** Cuenta los picks hasta hoy inclusive. Los de mañana todavía no existen para la app. */
export function resumen(picks: Pick[], hoy: string): Resumen {
  const r: Resumen = { acertados: 0, fallados: 0, pendientes: 0, anulados: 0, porcentaje: null };
  for (const p of picks) {
    if (p.inicio.slice(0, 10) > hoy) continue;
    if (p.estado === 'acertado') r.acertados++;
    else if (p.estado === 'fallado') r.fallados++;
    else if (p.estado === 'anulado') r.anulados++;
    else r.pendientes++;
  }
  const cerrados = r.acertados + r.fallados;
  r.porcentaje = cerrados > 0 ? Math.round((r.acertados / cerrados) * 100) : null;
  return r;
}

/** Historial agrupado por día, del más reciente al más antiguo, sin días futuros. */
export function historialPorDia(picks: Pick[], hoy: string): { dia: string; picks: Pick[] }[] {
  const dias = new Map<string, Pick[]>();
  for (const p of picks) {
    const dia = p.inicio.slice(0, 10);
    if (dia > hoy) continue;
    if (!dias.has(dia)) dias.set(dia, []);
    dias.get(dia)!.push(p);
  }
  return [...dias.entries()]
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([dia, lista]) => ({ dia, picks: lista.sort(porHora) }));
}
