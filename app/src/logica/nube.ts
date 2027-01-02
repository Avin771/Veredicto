// Cómo se reparten los picks en Firebase y cómo se vuelven a juntar en la app.
// Lo usan la app, la web y los scripts de administración: así los tres hablan igual.
//
//   picks_publicos/{dia}  → lo puede ver cualquiera desde las 00:00 de ese día:
//                           los gratis y los Premium que ya terminaron (para el Historial).
//   picks_premium/{dia}   → solo para correos Premium vigentes: los Premium del día.

import { estadoDeCombinada, resultadoDeCombinada } from './combinada.ts';
import { leerArchivo, porProbabilidad, textoDelMarcador, type ArchivoPicks, type Estado, type ExtrasDelDia, type Marcador, type Pick } from './picks.ts';

/** Primer día del Historial. Los días anteriores no se suben. */
export const HISTORIAL_DESDE = '2026-12-10';

export interface DocPublico {
  /** Milisegundos de las 00:00 de ese día en Ecuador (en Firebase va como fecha). */
  publicarDesde: number;
  gratis: Pick[];
  /** Premium que ya terminaron: acertados, fallados o anulados. */
  resultados: Pick[];
  /** Cuántos Premium hay ese día (sin decir cuáles), para el candado de "Hoy". */
  premiumCantidad: number;
  /** Ese día tuvo picks retirados: el Historial muestra "N aciertos" en vez de "N de M". */
  conOcultos: boolean;
  basquetEnLaManana: boolean;
}

export interface DocPremium {
  publicarDesde: number;
  /** Del más probable al menos probable: el primero es el destacado. */
  premium: Pick[];
}

/** 00:00 de un día en Ecuador (UTC-5), en milisegundos. */
export function inicioDelDia(dia: string): number {
  return Date.parse(`${dia}T00:00:00-05:00`);
}

/** Un pick sin campos vacíos: Firebase no acepta "undefined". */
function limpio(p: Pick): Pick {
  const o: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(p)) if (v !== undefined && k !== 'ocultoEnHistorial') o[k] = v;
  if (p.combinada) o.probabilidad = null; // no se publica una probabilidad del conjunto
  return o as unknown as Pick;
}

/**
 * Reparte el archivo completo de picks en documentos por día.
 * Los picks ocultos y los días antes de HISTORIAL_DESDE no se suben nunca.
 */
export function repartir(archivo: ArchivoPicks): Map<string, { publico: DocPublico; premium: DocPremium }> {
  const dias = new Map<string, Pick[]>();
  for (const p of archivo.picks) {
    const dia = p.inicio.slice(0, 10);
    if (dia < HISTORIAL_DESDE) continue;
    if (!dias.has(dia)) dias.set(dia, []);
    dias.get(dia)!.push(p);
  }
  const salida = new Map<string, { publico: DocPublico; premium: DocPremium }>();
  for (const [dia, todos] of [...dias].sort((a, b) => a[0].localeCompare(b[0]))) {
    const visibles = todos.filter((p) => !p.ocultoEnHistorial);
    const premium = visibles.filter((p) => p.tipo === 'premium').sort(porProbabilidad).slice(0, 4);
    const publicarDesde = inicioDelDia(dia);
    salida.set(dia, {
      publico: {
        publicarDesde,
        gratis: visibles.filter((p) => p.tipo === 'gratis').map(limpio),
        resultados: premium.filter((p) => p.estado !== 'pendiente').map(limpio),
        premiumCantidad: premium.length,
        conOcultos: todos.some((p) => p.ocultoEnHistorial),
        basquetEnLaManana: archivo.basquetEnLaManana.includes(dia),
      },
      premium: { publicarDesde, premium: premium.map(limpio) },
    });
  }
  return salida;
}

/**
 * Junta los documentos que se pudieron leer en el mismo formato que usa la app.
 * Los Premium del día (si la persona es Premium) reemplazan a sus versiones de "resultados".
 */
export function juntar(publicos: Record<string, Partial<DocPublico>>, premiumDeHoy: Pick[] | null, premiumDia?: string): ArchivoPicks {
  const picks: unknown[] = [];
  const extras: Record<string, ExtrasDelDia> = {};
  const basquet: string[] = [];
  for (const [dia, d] of Object.entries(publicos)) {
    extras[dia] = { premiumCantidad: d.premiumCantidad ?? 0, conOcultos: d.conOcultos === true };
    if (d.basquetEnLaManana) basquet.push(dia);
    picks.push(...(d.gratis ?? []));
    if (!(premiumDeHoy && dia === premiumDia)) picks.push(...(d.resultados ?? []));
  }
  if (premiumDeHoy) picks.push(...premiumDeHoy);
  // Se pasa por el mismo lector del archivo: un pick mal escrito se ignora y la app sigue.
  const archivo = leerArchivo(JSON.stringify({ premiumDesbloqueado: true, historialDesde: HISTORIAL_DESDE, basquetEnLaManana: basquet, picks }))!;
  return { ...archivo, extras };
}

// ---- Marcar resultados desde la web (solo administradores) ----

/** Lo que el administrador marca en un pick: el estado y, si los pone, los goles de cada equipo. */
export interface Marca {
  estado: Estado;
  marcador?: Marcador;
  /** Córners, remates o tarjetas que hubo (lo pone el servidor). */
  conteo?: number;
}

/** Los picks de un día tal como se guardan: gratis y Premium terminados (públicos) y todos los Premium. */
export interface PicksDelDia {
  gratis: Pick[];
  resultados: Pick[];
  premium: Pick[];
}

/** Con goles, el resultado se escribe solo ("Terminó 2-1 · 3 goles"). Sin goles, queda el texto que ya tenía. */
function conMarca(p: Pick, m: Marca, cuando: number): Pick {
  const o = { ...p, estado: m.estado, marcadoEn: cuando } as Pick & { marcadoEn: number };
  if (typeof m.conteo === 'number') o.conteo = m.conteo;
  else if (m.estado !== p.estado) delete o.conteo; // lo cambió Iván: la cuenta anterior ya no lo explica
  if (m.estado === 'pendiente') {
    delete o.resultado;
    delete o.marcador;
  } else if (m.marcador) {
    o.marcador = m.marcador;
    o.resultado = textoDelMarcador(p.pick, m.marcador);
  }
  return limpio(o);
}

/**
 * Marca un pick y devuelve el día como debe quedar.
 * Un Premium que termina pasa también a "resultados", para que salga en el Historial de todos;
 * si vuelve a "pendiente", sale de ahí.
 * "marcadoEn" queda en el pick para que el script de la noche sepa que esta marca viene de la web.
 */
export function marcar(dia: PicksDelDia, id: string, m: Marca, cuando = Date.now()): PicksDelDia {
  const enGratis = dia.gratis.some((p) => p.id === id);
  const enPremium = dia.premium.some((p) => p.id === id);
  if (!enGratis && !enPremium) throw new Error(`No encontré el pick ${id}.`);
  const gratis = dia.gratis.map((p) => (p.id === id ? conMarca(p, m, cuando) : p));
  const premium = dia.premium.map((p) => (p.id === id ? conMarca(p, m, cuando) : p));
  let resultados = dia.resultados.filter((p) => p.id !== id);
  if (enPremium && m.estado !== 'pendiente') resultados = [...resultados, premium.find((p) => p.id === id)!];
  return { gratis, resultados, premium };
}

/**
 * Marca uno de los picks de una combinada y, con eso, la combinada entera.
 * Si Iván ya marcó la combinada a mano, se respeta: solo se anota el pick.
 */
export function marcarSeleccion(dia: PicksDelDia, id: string, k: number, m: Marca, cuando = Date.now()): PicksDelDia {
  const p = [...dia.gratis, ...dia.premium].find((x) => x.id === id);
  const antes = p?.combinada?.selecciones;
  if (!p || !antes?.[k]) throw new Error(`No encontré el pick ${k + 1} de ${id}.`);
  const { marcador, conteo, ...resto } = antes[k];
  const nueva = { ...resto, estado: m.estado, ...(m.marcador && m.estado !== 'pendiente' ? { marcador: m.marcador } : {}), ...(typeof m.conteo === 'number' ? { conteo: m.conteo } : {}) };
  const selecciones = antes.map((s, i) => (i === k ? nueva : s));
  const aMano = p.estado !== estadoDeCombinada(antes);
  const con = (x: Pick): Pick => (x.id === id ? { ...x, combinada: { ...p.combinada!, selecciones }, ...(aMano ? {} : { resultado: resultadoDeCombinada(selecciones) }) } : x);
  const d = { gratis: dia.gratis.map(con), resultados: dia.resultados.map(con), premium: dia.premium.map(con) };
  return marcar(d, id, { estado: aMano ? p.estado : estadoDeCombinada(selecciones) }, cuando);
}

/** "ivan@gmail.com" → "iv***@gmail.com", para la marca de agua. */
export function correoTapado(correo: string): string {
  const [usuario, dominio] = correo.split('@');
  if (!dominio) return correo;
  return `${usuario.slice(0, 2)}***@${dominio}`;
}

// ---- Nombres de los campos en Firebase (los del documento de Iván) ----

/** Documento público tal como se guarda en Firebase. */
export function publicoAFirebase(d: DocPublico) {
  return {
    publicar_desde: new Date(d.publicarDesde),
    gratis: d.gratis,
    resultados: d.resultados,
    premium_cantidad: d.premiumCantidad,
    con_ocultos: d.conOcultos,
    basquet_en_la_manana: d.basquetEnLaManana,
  };
}

/**
 * El pick extra del día (para quien ve el video en Android): el 2.º Premium más probable.
 * El destacado (el 1.º) queda solo para Premium. Con menos de 2 Premium, ese día no hay pick extra.
 */
export function pickExtra(d: DocPremium): Pick | null {
  return d.premium[1] ?? null;
}

/** Documento del pick extra tal como se guarda en Firebase. */
export function extraAFirebase(d: DocPremium) {
  return { publicar_desde: new Date(d.publicarDesde), pick: pickExtra(d) };
}

/** Documento Premium tal como se guarda en Firebase. */
export function premiumAFirebase(d: DocPremium) {
  return { publicar_desde: new Date(d.publicarDesde), premium: d.premium };
}

/** Lee un documento público de Firebase (los campos que falten quedan vacíos). */
export function publicoDeFirebase(datos: Record<string, unknown>): Partial<DocPublico> {
  const lista = (v: unknown) => (Array.isArray(v) ? (v as Pick[]) : []);
  return {
    gratis: lista(datos.gratis),
    resultados: lista(datos.resultados),
    premiumCantidad: typeof datos.premium_cantidad === 'number' ? datos.premium_cantidad : 0,
    conOcultos: datos.con_ocultos === true,
    basquetEnLaManana: datos.basquet_en_la_manana === true,
  };
}
