// Cómo se decidió un pick: lo que muestran la tarjeta cerrada y el resumen.
// Usa la "regla" del JSON diario; los picks viejos (sin regla) se entienden por su texto.
import { equipos, type Marcador, type Pick, type Regla } from './picks.ts';

/** Goles de cada equipo: el marcador guardado, o lo que dice "Terminó 3-2". */
export function marcadorDe(p: Pick): Marcador | null {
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

/** La regla del pick; si no vino (picks viejos), se deduce de su texto. */
export function reglaDe(p: Pick): Regla | null {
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
  const m = marcadorDe(p);
  const regla = reglaDe(p);
  if (!m || !regla || (p.estado !== 'acertado' && p.estado !== 'fallado')) return null;
  const marca = p.estado === 'acertado' ? '✓' : '✗';
  const [local, visita] = equipos(p.partido).map(corto);
  const total = m.local + m.visita;
  if (regla.tipo === 'total_goles' && typeof regla.linea === 'number') {
    const necesita = regla.lado === 'menos' ? `${Math.ceil(regla.linea) - 1} o menos` : `${Math.floor(regla.linea) + 1} o más`;
    return `${total} ${total === 1 ? 'gol' : 'goles'} en total · necesitaba ${necesita} ${marca}`;
  }
  if (regla.tipo === 'ganador' && (regla.equipo === 'local' || regla.equipo === 'visita')) {
    if (m.local === m.visita) return `Empataron ${m.local}-${m.visita} ${marca}`;
    const gano = m.local > m.visita ? local : visita;
    return `${gano} ganó ${Math.max(m.local, m.visita)}-${Math.min(m.local, m.visita)} ${marca}`;
  }
  return null;
}
