// Cómo se reparten los picks en Firebase y cómo se vuelven a juntar en la app.
// Lo usan la app, la web y los scripts de administración: así los tres hablan igual.
//
//   picks_publicos/{dia}  → lo puede ver cualquiera desde las 00:00 de ese día:
//                           los gratis y los Premium que ya terminaron (para el Historial).
//   picks_premium/{dia}   → solo para correos Premium vigentes: los Premium del día.

import { leerArchivo, type ArchivoPicks, type ExtrasDelDia, type Pick } from './picks.ts';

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
  return o as unknown as Pick;
}

const porProbabilidad = (a: Pick, b: Pick) => b.probabilidad - a.probabilidad;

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
