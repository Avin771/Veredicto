// Marca automática: decide si un pick acertó o falló con el marcador (y las estadísticas) del partido.
// Se usa igual en el servidor (que marca) y en las pruebas. Ante cualquier duda devuelve null:
// entonces el pick queda pendiente para que lo marque Iván.
import { reglaDe } from './decision.ts';
import { equipos, type Marcador, type Pick } from './picks.ts';

export interface Partido {
  fase: 'antes' | 'jugando' | 'final';
  marcador: Marcador;
  /** Sin prórroga ni penales, si se conoce. */
  reglamentario?: Marcador;
  prorroga?: boolean;
  suspendido?: boolean;
  /** Estadísticas por equipo, si ESPN las da. */
  corners?: Marcador;
  remates?: Marcador;
}

export interface Decision {
  estado: 'acertado' | 'fallado';
  /** Decidido antes del final (por ejemplo, el 3.er gol en "Más de 2.5"): se confirma en dos revisiones. */
  adelantado: boolean;
  /** Marcador con el que se marca. */
  marcador: Marcador;
}

const sinTildes = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// Nombres en español que ESPN y el partido escriben en inglés.
const ALIAS: Record<string, string> = {
  filadelfia: 'philadelphia', 'nueva york': 'new york', 'nueva jersey': 'new jersey', 'san luis': 'st louis', montreal: 'montreal',
  'los angeles': 'los angeles', 'las vegas': 'vegas', 'bayern munich': 'bayern', 'inter de milan': 'inter', milan: 'milan',
};
const conAlias = (t: string) => {
  let x = sinTildes(t);
  for (const [es, en] of Object.entries(ALIAS)) x = x.replace(new RegExp(`\\b${es}\\b`, 'g'), en);
  return x;
};
const palabras = (t: string) => sinTildes(t).replace(/[^a-z0-9 ]/g, ' ').split(' ').filter((w) => w.length >= 3 && !['club', 'the', 'real'].includes(w));

/** ¿De qué equipo habla el pick? "Sevilla: más de 1.5 goles" → local o visita. */
export function equipoDe(p: Pick, nombre: string): 'local' | 'visita' | null {
  const [l, v] = p.local && p.visita ? [p.local, p.visita] : equipos(p.partido);
  const n = conAlias(nombre).replace(/\(.*?\)/g, '').trim();
  const empieza = (equipo: string) => sinTildes(equipo).startsWith(n) || n.startsWith(sinTildes(equipo).split(' ')[0]);
  const comunes = (equipo: string) => palabras(equipo).filter((w) => palabras(n).includes(w)).length;
  const pl = (empieza(l) ? 2 : 0) + comunes(l);
  const pv = (empieza(v) ? 2 : 0) + comunes(v);
  if (pl === pv) return null;
  return pl > pv ? 'local' : 'visita';
}

type Lado = 'mas' | 'menos';
const lado = (t: string): Lado => (sinTildes(t).startsWith('mas') ? 'mas' : 'menos');

/** "Más de X": se decide en cuanto lo pasa. "Menos de X": falla en cuanto lo pasa; acierta al final. */
function linea(valor: number, l: Lado, x: number, final: boolean): { estado: 'acertado' | 'fallado'; adelantado: boolean } | null {
  if (valor > x) return { estado: l === 'mas' ? 'acertado' : 'fallado', adelantado: !final };
  if (final) return { estado: l === 'mas' ? 'fallado' : 'acertado', adelantado: false };
  return null;
}

/** ¿Cuenta la prórroga? Si la regla no lo dice: en hockey sí (como en las apuestas de la NHL), en fútbol no. */
const cuentaProrroga = (p: Pick) =>
  typeof p.regla?.incluye_prorroga === 'boolean' ? p.regla.incluye_prorroga : /(con|incluye|incluida|incl\.?) pr[oó]rroga/i.test(p.pick) || (!/sin pr[oó]rroga/i.test(p.pick) && p.deporte === 'hockey');

/** Decide el pick, o null si todavía no se sabe o no se puede saber solo. */
export function decidir(p: Pick, m: Partido): Decision | null {
  if (p.estado !== 'pendiente' || m.suspendido || m.fase === 'antes') return null;
  const final = m.fase === 'final';
  // Marcador que vale para el pick: con o sin prórroga.
  let marcador = m.marcador;
  if (!cuentaProrroga(p) && m.prorroga) {
    if (!m.reglamentario) return null; // fue a prórroga y no se sabe cómo terminó el tiempo normal
    marcador = m.reglamentario;
  }
  // Durante la prórroga, si no cuenta, el tiempo normal ya terminó: se decide como final.
  const finalEfectivo = final || (!cuentaProrroga(p) && Boolean(m.prorroga) && Boolean(m.reglamentario));
  const r = (x: { estado: 'acertado' | 'fallado'; adelantado: boolean } | null): Decision | null => (x ? { ...x, marcador } : null);
  // Se quitan aclaraciones como "(con prórroga)" y "totales" para leer el mercado.
  const texto = p.pick.replace(/\s*\((con|sin|incluye|incluida|incl\.?) pr[oó]rroga\)/i, '').replace(/\s+(totales|en total)$/i, '').trim();
  const total = marcador.local + marcador.visita;

  // Total de goles o puntos (con regla del JSON o por el texto).
  const regla = reglaDe({ ...p, pick: texto });
  if (regla?.tipo === 'total_goles' && typeof regla.linea === 'number') return r(linea(total, regla.lado === 'menos' ? 'menos' : 'mas', regla.linea, finalEfectivo));
  const totalTexto = /^(Más|Mas|Menos) de (\d+(?:[.,]\d+)?) (goles|puntos)$/i.exec(texto);
  if (totalTexto) return r(linea(total, lado(totalTexto[1]), Number(totalTexto[2].replace(',', '.')), finalEfectivo));

  // Quién gana (solo al final; en fútbol el empate es fallo).
  if (regla?.tipo === 'ganador' && (regla.equipo === 'local' || regla.equipo === 'visita')) {
    if (!finalEfectivo) return null;
    const nuestro = regla.equipo === 'local' ? marcador.local : marcador.visita;
    const otro = regla.equipo === 'local' ? marcador.visita : marcador.local;
    if (nuestro === otro && p.deporte !== 'futbol') return null; // empate raro fuera del fútbol: que lo vea Iván
    return r({ estado: nuestro > otro ? 'acertado' : 'fallado', adelantado: false });
  }
  const gana = /^Gana (.+)$/i.exec(texto) ?? /^(.+?) gana$/i.exec(texto);
  if (gana) {
    const eq = equipoDe(p, gana[1]);
    if (!eq || !finalEfectivo) return null;
    const nuestro = eq === 'local' ? marcador.local : marcador.visita;
    const otro = eq === 'local' ? marcador.visita : marcador.local;
    if (nuestro === otro && p.deporte !== 'futbol') return null;
    return r({ estado: nuestro > otro ? 'acertado' : 'fallado', adelantado: false });
  }

  // Ambos equipos marcan.
  const ambos = /^Ambos equipos marcan(?::?\s*(Sí|Si|No))?$/i.exec(texto);
  const reglaAmbos = p.regla?.tipo === 'ambos_marcan';
  if (ambos || reglaAmbos) {
    const valor = (p.regla as { valor?: unknown } | undefined)?.valor;
    const si = reglaAmbos && typeof valor === 'boolean' ? valor : !ambos?.[1] || sinTildes(ambos[1]) === 'si';
    const marcaron = marcador.local > 0 && marcador.visita > 0;
    if (marcaron) return r({ estado: si ? 'acertado' : 'fallado', adelantado: !finalEfectivo });
    if (finalEfectivo) return r({ estado: si ? 'fallado' : 'acertado', adelantado: false });
    return null;
  }

  // Estadísticas de un equipo: "Sevilla: más de 1.5 goles", "Atlético: menos de 4.5 córners propios", "Real Madrid: más de 12.5 remates".
  const deEquipo = /^(.+?)(?::| marca)\s*(más|mas|menos) de (\d+(?:[.,]\d+)?) (goles|córners propios|corners propios|córners|corners|remates)$/i.exec(texto);
  if (deEquipo) {
    const eq = equipoDe(p, deEquipo[1]);
    if (!eq) return null;
    const que = sinTildes(deEquipo[4]);
    const fuente = que.startsWith('goles') ? marcador : que.startsWith('corner') ? m.corners : m.remates;
    if (!fuente) return null;
    const valor = eq === 'local' ? fuente.local : fuente.visita;
    // Córners y remates se cuentan con el partido entero (incluida la prórroga, si hubo, es raro): solo goles usa el marcador elegido.
    return r(linea(valor, lado(deEquipo[2]), Number(deEquipo[3].replace(',', '.')), que.startsWith('goles') ? finalEfectivo : final));
  }

  // "Fenerbahçe gana por 3 goles o más": al final, diferencia de N o más a favor de ese equipo.
  const porGoles = /^(.+?) gana por (\d+) (goles?|puntos?) o más$/i.exec(texto);
  if (porGoles) {
    const eq = equipoDe(p, porGoles[1]);
    if (!eq || !finalEfectivo) return null;
    const dif = eq === 'local' ? marcador.local - marcador.visita : marcador.visita - marcador.local;
    return r({ estado: dif >= Number(porGoles[2]) ? 'acertado' : 'fallado', adelantado: false });
  }

  // Hándicap: "Inter: hándicap -1", "Inter: hándicap -1.5". Solo al final. Si queda en empate exacto (se devuelve), lo ve Iván.
  const hand = /^(.+?):\s*h[aá]ndicap\s*([+-]?\d+(?:[.,]\d+)?)$/i.exec(texto);
  if (hand) {
    const eq = equipoDe(p, hand[1]);
    if (!eq || !finalEfectivo) return null;
    const h = Number(hand[2].replace(',', '.'));
    const dif = (eq === 'local' ? marcador.local - marcador.visita : marcador.visita - marcador.local) + h;
    if (dif === 0) return null;
    return r({ estado: dif > 0 ? 'acertado' : 'fallado', adelantado: false });
  }

  // Córners del partido: "Más de 9.5 córners".
  const corners = /^(Más|Mas|Menos) de (\d+(?:[.,]\d+)?) (córners|corners)$/i.exec(texto);
  if (corners && m.corners) return r(linea(m.corners.local + m.corners.visita, lado(corners[1]), Number(corners[2].replace(',', '.')), final));

  // Tarjetas, jugadores y todo lo demás: lo marca Iván.
  return null;
}
