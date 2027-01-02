// Cómo se decidió un pick: lo que muestran la tarjeta cerrada y el resumen.
// Usa la "regla" del JSON diario; los picks viejos (sin regla) se entienden por su texto.
import { comoSeDecidioCombinada } from './combinada.ts';
import { equipos, type Marcador, type Pick, type Regla } from './picks.ts';

/** Goles de cada equipo: el marcador guardado, o lo que dice "Terminó 3-2". */
export function marcadorDe(p: Pick): Marcador | null {
  if (p.combinada) return null; // son varios partidos
  if (p.marcador) return p.marcador;
  const m = /(\d{1,3})\s*-\s*(\d{1,3})/.exec(p.resultado ?? '');
  return m ? { local: Number(m[1]), visita: Number(m[2]) } : null;
}

const sinTildes = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/** Iniciales para el círculo de un equipo: las del JSON, o 3 letras de su nombre. */
export function siglasDe(p: Pick): { local: string; visita: string } {
  if (p.siglas) return p.siglas;
  const [l, v] = equipos(p.partido);
  const tres = (nombre: string) => {
    const palabras = sinTildes(nombre).toUpperCase().replace(/[^A-Z0-9 ]/g, '').split(' ').filter(Boolean);
    const larga = palabras.find((w) => w.length >= 3 && !/^(FC|CF|AC|SC|CD|AL|UD|RC|SV|VFB|VFL)$/.test(w)) ?? palabras[0] ?? '';
    return larga.slice(0, 3) || '?';
  };
  return { local: tres(l), visita: tres(v) };
}

/** Básquet y fútbol americano se cuentan en puntos; fútbol y hockey, en goles. */
export const enPuntos = (p: Pick) => p.deporte === 'basquet' || p.deporte === 'americano';

/** La regla del pick; si no vino (picks viejos), se deduce de su texto. */
export function reglaDe(p: Pick): Regla | null {
  // "Menos de 39.5 puntos" (NBA y NFL): el JSON lo manda como "otro", pero es un total como el de goles.
  const puntos = /^(Más|Mas|Menos) de (\d+(?:[.,]\d+)?) puntos$/i.exec(p.pick.trim());
  if (enPuntos(p) && puntos && (!p.regla || p.regla.tipo === 'otro')) {
    return { ...p.regla, tipo: 'total_goles', lado: /^menos/i.test(puntos[1]) ? 'menos' : 'mas', linea: Number(puntos[2].replace(',', '.')) };
  }
  if (p.regla) return p.regla;
  const goles = /^(Más|Menos) de (\d+(?:\.\d+)?) goles$/i.exec(p.pick.trim());
  if (goles) return { tipo: 'total_goles', lado: goles[1].toLowerCase().startsWith('m\u00e1s') || goles[1].toLowerCase() === 'mas' ? 'mas' : 'menos', linea: Number(goles[2]) };
  const gana = /^(.+?) gana\b/i.exec(p.pick.trim());
  if (gana) {
    const [l, v] = equipos(p.partido).map((x) => sinTildes(x).toLowerCase());
    const quien = sinTildes(gana[1]).toLowerCase();
    if (l.startsWith(quien) || quien.startsWith(l.split(' ')[0])) return { tipo: 'ganador', equipo: 'local' };
    if (v.startsWith(quien) || quien.startsWith(v.split(' ')[0])) return { tipo: 'ganador', equipo: 'visita' };
  }
  return null;
}

/** ¿Este total de goles cumple la línea? (null si la regla no es de goles). */
export function cumpleLinea(regla: Regla | null, total: number): boolean | null {
  if (!regla || regla.tipo !== 'total_goles' || typeof regla.linea !== 'number') return null;
  return regla.lado === 'menos' ? total < regla.linea : total > regla.linea;
}

const corto = (nombre: string) => nombre.replace(/\s+(FC|CF|SC)$/i, '');

/**
 * Frase de "Cómo se decidió", por ejemplo "5 goles en total · necesitaba 6 o más ✗".
 * El ✓ o ✗ sale del estado marcado (lo que manda), no de la cuenta.
 * Devuelve null si no hay marcador o la regla no se puede explicar sola (tipo "otro").
 */
export function comoSeDecidio(p: Pick): string | null {
  if (p.combinada) return comoSeDecidioCombinada(p);
  const m = marcadorDe(p);
  const regla = reglaDe(p);
  const cuenta = lineaDeConteo(p);
  if (cuenta) {
    if (typeof p.conteo !== 'number' || (p.estado !== 'acertado' && p.estado !== 'fallado')) return null;
    const n = p.conteo;
    const necesita = cuenta.lado === 'menos' ? `${Math.ceil(cuenta.linea) - 1} o menos` : `${Math.floor(cuenta.linea) + 1} o más`;
    const cosas = `${n} ${n === 1 ? UNO[cuenta.que] : cuenta.que}`;
    const verbo = cuenta.que === 'córners' ? 'sacó' : cuenta.que === 'remates' ? 'hizo' : 'vio';
    return `${cuenta.equipo ? `${cuenta.nombre} ${verbo} ${cosas}` : `${cosas} en total`} · necesitaba ${necesita} ${p.estado === 'acertado' ? '✓' : '✗'}`;
  }
  const suya = lineaDeEquipo(p);
  if (m && suya && (p.estado === 'acertado' || p.estado === 'fallado')) {
    const n = m[suya.equipo];
    const necesita = suya.lado === 'menos' ? `${Math.ceil(suya.linea) - 1} o menos` : `${Math.floor(suya.linea) + 1} o más`;
    return `${suya.nombre} hizo ${n} ${n === 1 ? suya.unidad.replace(/e?s$/, '') : suya.unidad} · necesitaba ${necesita} ${p.estado === 'acertado' ? '✓' : '✗'}`;
  }
  if (!m || !regla || (p.estado !== 'acertado' && p.estado !== 'fallado')) return null;
  const marca = p.estado === 'acertado' ? '✓' : '✗';
  const [local, visita] = equipos(p.partido).map(corto);
  const total = m.local + m.visita;
  if (regla.tipo === 'total_goles' && typeof regla.linea === 'number') {
    const necesita = regla.lado === 'menos' ? `${Math.ceil(regla.linea) - 1} o menos` : `${Math.floor(regla.linea) + 1} o más`;
    const unidad = enPuntos(p) ? 'puntos' : total === 1 ? 'gol' : 'goles';
    return `${total} ${unidad} en total · necesitaba ${necesita} ${marca}`;
  }
  if (regla.tipo === 'ganador' && (regla.equipo === 'local' || regla.equipo === 'visita')) {
    if (m.local === m.visita) return `Empataron ${m.local}-${m.visita} ${marca}`;
    const gano = m.local > m.visita ? local : visita;
    return `${gano} ganó ${Math.max(m.local, m.visita)}-${Math.min(m.local, m.visita)} ${marca}`;
  }
  return null;
}

// ---- De qué equipo habla el pick ----
const plano = (t: string) => sinTildes(t).toLowerCase();

// Nombres en español que ESPN y el partido escriben en inglés.
const ALIAS: Record<string, string> = {
  filadelfia: 'philadelphia', 'nueva york': 'new york', 'nueva jersey': 'new jersey', 'san luis': 'st louis', montreal: 'montreal',
  'los angeles': 'los angeles', 'las vegas': 'vegas', 'bayern munich': 'bayern', 'inter de milan': 'inter', milan: 'milan',
};
const conAlias = (t: string) => {
  let x = plano(t);
  for (const [es, en] of Object.entries(ALIAS)) x = x.replace(new RegExp(`\\b${es}\\b`, 'g'), en);
  return x;
};
const palabras = (t: string) => plano(t).replace(/[^a-z0-9 ]/g, ' ').split(' ').filter((w) => w.length >= 3 && !['club', 'the', 'real'].includes(w));

/** ¿De qué equipo habla el pick? "Sevilla: más de 1.5 goles" → local o visita. */
export function equipoDe(p: Pick, nombre: string): 'local' | 'visita' | null {
  const [l, v] = p.local && p.visita ? [p.local, p.visita] : equipos(p.partido);
  const n = conAlias(nombre).replace(/\(.*?\)/g, '').trim();
  const empieza = (equipo: string) => plano(equipo).startsWith(n) || n.startsWith(plano(equipo).split(' ')[0]);
  const comunes = (equipo: string) => palabras(equipo).filter((w) => palabras(n).includes(w)).length;
  const pl = (empieza(l) ? 2 : 0) + comunes(l);
  const pv = (empieza(v) ? 2 : 0) + comunes(v);
  if (pl === pv) return null;
  return pl > pv ? 'local' : 'visita';
}

const UNO = { córners: 'córner', remates: 'remate', tarjetas: 'tarjeta' } as const;

export interface LineaDeConteo {
  que: keyof typeof UNO;
  /** null: de los dos equipos juntos. */
  equipo: 'local' | 'visita' | null;
  nombre: string;
  lado: 'mas' | 'menos';
  linea: number;
}

/** "Benfica: más de 5.5 córners", "Más de 3.5 tarjetas". null si no es de córners, remates o tarjetas, o si no se sabe de qué equipo. */
export function lineaDeConteo(p: Pick): LineaDeConteo | null {
  const m = /^(?:(.+?)(?::| marca)\s*)?(más|mas|menos) de (\d+(?:[.,]\d+)?) (córners|corners|remates|tarjetas)(?: propios| propias)?(?: totales| en total)?$/i.exec(p.pick.trim());
  if (!m) return null;
  const equipo = m[1] ? equipoDe(p, m[1]) : null;
  if (m[1] && !equipo) return null;
  const que = plano(m[4]);
  return {
    que: que === 'corners' ? 'córners' : que === 'remates' ? 'remates' : 'tarjetas',
    equipo,
    nombre: m[1]?.trim() ?? '',
    lado: plano(m[2]) === 'mas' ? 'mas' : 'menos',
    linea: Number(m[3].replace(',', '.')),
  };
}

export interface LineaDeEquipo {
  equipo: 'local' | 'visita';
  /** Como lo escribe el pick: "Suns". */
  nombre: string;
  lado: 'mas' | 'menos';
  linea: number;
  unidad: 'goles' | 'puntos';
}

/** "Suns: más de 111.5 puntos" o "Sevilla: más de 1.5 goles". null si no es de un equipo del partido (por ejemplo, de un jugador). */
export function lineaDeEquipo(p: Pick): LineaDeEquipo | null {
  if (p.combinada) return null;
  const m = /^(.+?):\s*(más|mas|menos) de (\d+(?:[.,]\d+)?) (goles|puntos)$/i.exec(p.pick.trim());
  if (!m) return null;
  const equipo = equipoDe(p, m[1]);
  if (!equipo) return null;
  const unidad = m[4].toLowerCase() as 'goles' | 'puntos';
  if (unidad === 'puntos') {
    // Los jugadores también llevan puntos: todas las palabras tienen que ser del nombre del equipo.
    const [l, v] = p.local && p.visita ? [p.local, p.visita] : equipos(p.partido);
    const suyas = palabras(equipo === 'local' ? l : v);
    const dichas = palabras(conAlias(m[1]));
    if (!dichas.length || !dichas.every((w) => suyas.includes(w))) return null;
  }
  return { equipo, nombre: m[1].trim(), lado: plano(m[2]) === 'mas' ? 'mas' : 'menos', linea: Number(m[3].replace(',', '.')), unidad };
}
