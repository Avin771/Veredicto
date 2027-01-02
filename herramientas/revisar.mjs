// Revisor del archivo de picks de Veredicto.
//
// Uso:
//   node herramientas/revisar.mjs                      revisa datos/picks.json contra la última versión subida (git)
//   node herramientas/revisar.mjs archivo.json         revisa otro archivo
//   node herramientas/revisar.mjs nuevo.json --anterior viejo.json
//
// Si encuentra un ERROR, termina con código 1 y el archivo no debe subirse.
// Los AVISOS no bloquean; solo llaman la atención.

import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { nombraCasa } from './casas.mjs';

const DEPORTES = ['futbol', 'basquet', 'hockey', 'americano'];
const TIPOS = ['gratis', 'premium'];
const ESTADOS = ['pendiente', 'acertado', 'fallado', 'anulado'];
const CERRADOS = ['acertado', 'fallado', 'anulado'];
// Palabras que dan a entender que algo es seguro. La app nunca debe decir eso.
const PALABRAS_PROHIBIDAS = [
  'seguro', 'segura', 'asegurado', 'fijo', 'fija', 'garantizado', 'garantizada',
  'garantía', 'sin riesgo', 'infalible', '100%', 'imposible fallar', 'regalado',
];
// Campos que no pueden cambiar una vez que el partido empezó.
const CAMPOS_CONGELADOS = [
  'inicio', 'deporte', 'partido', 'pick', 'tipo', 'probabilidad',
  'probabilidadMercado', 'esperado', 'cuotaVista', 'cuotaMinima',
];
// Frases que ponen excusas o nombran fuentes. El texto nunca dice que faltan datos.
const FRASES_EXCUSA = [
  'según la fuente', 'segun la fuente', 'la fuente', 'las fuentes', 'fuentes',
  'faltan datos', 'falta de datos', 'no hay datos', 'sin datos', 'no tenemos datos',
  'datos insuficientes', 'no encontramos', 'no se encontraron',
];
// Días de la etapa de prueba que Iván decidió retirar completos. Es la única excepción a "no se borra nada".
const DIAS_RETIRADOS = ['2026-12-12'];
// Picks que Iván cambió por otro antes de que empezara el partido (con herramientas/firebase/reemplazar.mjs).
const REEMPLAZADOS = ['2026-12-24-besiktas-eskisehirspor-goles'];
const MAX_GRATIS_POR_DEPORTE = 1;
// Desde el 22/12, Iván decide cada día cuántos gratis van de cada deporte (sin límite por deporte).
const GRATIS_LIBRE_DESDE = '2026-12-22';
// Días con más picks gratis de fútbol por decisión de Iván.
const EXCEPCIONES_GRATIS = { '2026-12-13': { futbol: 3 } };
// Hasta 4 Premium al día, con cualquier mezcla de deportes (la app muestra 4 como máximo).
const MAX_PREMIUM_POR_DIA = 4;
// Reglas de escritura del documento (cuota mínima 1.50, 3 datos en "Por qué").
// Solo para picks desde esta fecha: los anteriores ya están publicados y no se tocan.
const REGLAS_DESDE = '2026-12-10';
const CUOTA_MINIMA = 1.5;
const DATOS_POR_QUE = 3;

/** Hora actual de Ecuador (UTC-5, sin horario de verano) como "AAAA-MM-DDTHH:MM". */
export function ahoraEcuador(fecha = new Date()) {
  return new Date(fecha.getTime() - 5 * 3600 * 1000).toISOString().slice(0, 16);
}

/**
 * Revisa un archivo de picks. `anterior` es la versión ya publicada (o null).
 * Devuelve { errores: string[], avisos: string[] }.
 */
export function revisar(datos, anterior = null, ahora = ahoraEcuador()) {
  const errores = [];
  const avisos = [];
  const err = (m) => errores.push(m);

  if (typeof datos !== 'object' || datos === null || Array.isArray(datos)) {
    return { errores: ['El archivo no tiene la forma esperada (debe ser un objeto con "picks").'], avisos };
  }
  if (datos.version !== 1) err('"version" debe ser 1.');
  if (typeof datos.actualizado !== 'string' || Number.isNaN(Date.parse(datos.actualizado))) {
    err('"actualizado" debe ser una fecha y hora, por ejemplo "2026-12-08T23:40:00-05:00".');
  }
  if (typeof datos.premiumDesbloqueado !== 'boolean') err('"premiumDesbloqueado" debe ser true o false.');
  if (!Array.isArray(datos.picks)) {
    err('"picks" debe ser una lista.');
    return { errores, avisos };
  }

  const ids = new Set();
  const porDia = new Map();

  datos.picks.forEach((p, i) => {
    const q = `Pick ${i + 1}${p && p.id ? ` (${p.id})` : ''}`;
    if (typeof p !== 'object' || p === null) return err(`${q}: no es un objeto.`);

    const texto = (campo, opcional = false) => {
      const v = p[campo];
      if (v === undefined && opcional) return;
      if (typeof v !== 'string' || v.trim() === '') err(`${q}: falta "${campo}" (texto).`);
    };
    texto('id'); texto('competicion'); texto('partido'); texto('pick');
    texto('lugar', true); texto('resultado', true);

    if (typeof p.id === 'string') {
      if (ids.has(p.id)) err(`${q}: el id está repetido.`);
      ids.add(p.id);
    }
    const inicioValido = typeof p.inicio === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(p.inicio) && !Number.isNaN(Date.parse(p.inicio + ':00Z'));
    if (!inicioValido) {
      err(`${q}: "inicio" debe ser fecha y hora de Ecuador, por ejemplo "2026-12-09T15:00".`);
    }
    if (!DEPORTES.includes(p.deporte)) err(`${q}: "deporte" debe ser ${DEPORTES.join(' o ')}.`);
    if (!TIPOS.includes(p.tipo)) err(`${q}: "tipo" debe ser ${TIPOS.join(' o ')}.`);
    if (!ESTADOS.includes(p.estado)) err(`${q}: "estado" debe ser ${ESTADOS.join(', ')}.`);

    for (const campo of ['probabilidad', 'probabilidadMercado']) {
      const v = p[campo];
      if (campo === 'probabilidadMercado' && v === undefined) continue; // opcional
      if (campo === 'probabilidad' && v === null && p.combinada) continue; // una combinada no publica probabilidad
      if (typeof v !== 'number' || v <= 0 || v >= 100) err(`${q}: "${campo}" debe ser un número entre 1 y 99 (sin el signo %).`);
    }
    if (p.esperado !== undefined) {
      const x = p.esperado;
      if (typeof x !== 'object' || x === null || typeof x.valor !== 'string' || !x.valor.trim() || typeof x.texto !== 'string' || !x.texto.trim()) {
        err(`${q}: "esperado" debe ser { "valor": "10.5", "texto": "Córners esperados" }.`);
      }
    }
    if (p.combinada !== undefined) {
      const ss = p.combinada?.selecciones;
      const bien = (s) => s && ['inicio', 'competicion', 'partido', 'pick'].every((c) => typeof s[c] === 'string' && s[c].trim()) && DEPORTES.includes(s.deporte);
      if (!Array.isArray(ss) || ss.length < 2 || !ss.every(bien)) err(`${q}: la combinada necesita al menos 2 picks, cada uno con inicio, deporte, competición, partido y pick.`);
      else if (ss.some((s) => s.inicio < p.inicio)) err(`${q}: la combinada debe empezar con su primer partido.`);
    }
    for (const campo of ['cuotaVista', 'cuotaMinima']) {
      const v = p[campo];
      if (typeof v !== 'number' || v <= 1 || v > 100) err(`${q}: "${campo}" debe ser un número mayor que 1, por ejemplo 1.66.`);
    }
    for (const campo of ['porQue', 'aTenerEnCuenta']) {
      const v = p[campo];
      if (!Array.isArray(v) || v.some((x) => typeof x !== 'string' || x.trim() === '')) {
        err(`${q}: "${campo}" debe ser una lista de frases (puede estar vacía en "aTenerEnCuenta").`);
      }
    }
    if (Array.isArray(p.porQue) && p.porQue.length === 0) err(`${q}: "porQue" no puede estar vacío: cada pick lleva su porqué.`);

    // Lenguaje honesto: nada que suene a seguro.
    const todo = [p.pick, p.partido, p.combinada?.titulo, p.combinada?.nota, ...(Array.isArray(p.porQue) ? p.porQue : []), ...(Array.isArray(p.aTenerEnCuenta) ? p.aTenerEnCuenta : [])]
      .filter((x) => typeof x === 'string').join(' ').toLowerCase();
    for (const palabra of PALABRAS_PROHIBIDAS) {
      const re = new RegExp(`(^|[^a-záéíóúñ])${palabra.replace(/[%]/g, '\\%')}($|[^a-záéíóúñ])`, 'i');
      if (re.test(todo)) err(`${q}: usa "${palabra}". La app nunca debe dar a entender que algo es seguro.`);
    }
    // Sin nombres de casas de apuestas: cada persona apuesta donde quiere.
    if (nombraCasa(todo)) err(`${q}: nombra una casa de apuestas. Escribe "las casas de apuestas" en general.`);
    // Sin excusas: no se nombran fuentes ni se dice que faltan datos.
    for (const frase of FRASES_EXCUSA) {
      const re = new RegExp(`(^|[^a-záéíóúñ])${frase}($|[^a-záéíóúñ])`, 'i');
      if (re.test(todo)) {
        err(`${q}: dice "${frase}". El texto no nombra fuentes ni dice que faltan datos: usa otro dato real o baja la estimación.`);
        break;
      }
    }

    // Reglas de escritura, para picks nuevos.
    if (inicioValido && p.inicio.slice(0, 10) >= REGLAS_DESDE) {
      if (typeof p.cuotaMinima === 'number' && p.cuotaMinima !== CUOTA_MINIMA) {
        err(`${q}: la cuota mínima es ${p.cuotaMinima}; debe ser ${CUOTA_MINIMA.toFixed(2)} para todos los picks.`);
      }
      if (Array.isArray(p.porQue) && p.porQue.length !== DATOS_POR_QUE) {
        avisos.push(`${q}: "porQue" tiene ${p.porQue.length} dato(s); lo acordado son ${DATOS_POR_QUE} datos concretos con números.`);
      }
    }

    if (typeof p.cuotaVista === 'number' && typeof p.cuotaMinima === 'number' && p.cuotaVista < p.cuotaMinima) {
      avisos.push(`${q}: la cuota vista (${p.cuotaVista}) está por debajo de la mínima (${p.cuotaMinima}). La app lo mostrará como "no conviene".`);
    }
    if (typeof p.inicio === 'string' && p.estado === 'pendiente' && p.inicio.slice(0, 10) < ahora.slice(0, 10)) {
      avisos.push(`${q}: es de un día anterior y sigue "pendiente". ¿Falta marcar el resultado?`);
    }
    if (CERRADOS.includes(p.estado) && typeof p.inicio === 'string' && p.inicio > ahora) {
      err(`${q}: está marcado "${p.estado}" pero el partido todavía no empieza.`);
    }

    if (inicioValido && DEPORTES.includes(p.deporte) && TIPOS.includes(p.tipo)) {
      const dia = p.inicio.slice(0, 10);
      if (!porDia.has(dia)) porDia.set(dia, { gratis: { futbol: 0, basquet: 0, hockey: 0, americano: 0 }, premium: { futbol: 0, basquet: 0, hockey: 0, americano: 0 } });
      porDia.get(dia)[p.tipo][p.deporte] += 1;
    }
  });

  const NOMBRE = { futbol: 'fútbol', basquet: 'básquet', hockey: 'hockey', americano: 'fútbol americano' };
  for (const [dia, c] of porDia) {
    for (const d of DEPORTES) {
      if (dia >= GRATIS_LIBRE_DESDE) continue;
      const maxGratis = EXCEPCIONES_GRATIS[dia]?.[d] ?? MAX_GRATIS_POR_DEPORTE;
      if (c.gratis[d] > maxGratis) err(`${dia}: hay ${c.gratis[d]} picks gratis de ${NOMBRE[d]} (máximo ${maxGratis}).`);
    }
    // Antes del 10/12 la regla era: hasta 3 Premium, todos de fútbol.
    const premiumTotal = DEPORTES.reduce((suma, d) => suma + c.premium[d], 0);
    if (dia >= REGLAS_DESDE && premiumTotal > MAX_PREMIUM_POR_DIA) err(`${dia}: hay ${premiumTotal} picks Premium (máximo ${MAX_PREMIUM_POR_DIA} por día).`);
    if (dia < REGLAS_DESDE && premiumTotal > 3) err(`${dia}: hay ${premiumTotal} picks Premium (máximo 3 antes del ${REGLAS_DESDE}).`);
  }

  // Historial honesto: comparar con la versión ya publicada.
  if (anterior && Array.isArray(anterior.picks)) {
    const nuevos = new Map(datos.picks.filter((p) => p && typeof p.id === 'string').map((p) => [p.id, p]));
    for (const viejo of anterior.picks) {
      if (!viejo || typeof viejo.id !== 'string') continue;
      const nuevo = nuevos.get(viejo.id);
      if (!nuevo) {
        if (DIAS_RETIRADOS.includes(String(viejo.inicio).slice(0, 10))) continue;
        if (REEMPLAZADOS.includes(viejo.id) && viejo.estado === 'pendiente' && viejo.inicio > ahora) continue;
        err(`El pick "${viejo.id}" (${viejo.pick}) desapareció. Ningún pick publicado se puede borrar.`);
        continue;
      }
      if (CERRADOS.includes(viejo.estado) && nuevo.estado !== viejo.estado) {
        err(`El pick "${viejo.id}" ya estaba "${viejo.estado}" y ahora dice "${nuevo.estado}". Un resultado cerrado no se cambia.`);
      }
      if (typeof viejo.inicio === 'string' && viejo.inicio <= ahora) {
        for (const campo of CAMPOS_CONGELADOS) {
          if (JSON.stringify(viejo[campo]) !== JSON.stringify(nuevo[campo])) {
            err(`El pick "${viejo.id}" cambió "${campo}" después de empezar el partido. Eso no se permite.`);
          }
        }
      }
    }
    // Un pick nuevo solo se publica antes de que empiece su partido.
    const publicados = new Set(anterior.picks.filter((p) => p && typeof p.id === 'string').map((p) => p.id));
    for (const p of datos.picks) {
      if (p && typeof p.id === 'string' && !publicados.has(p.id) && typeof p.inicio === 'string' && p.inicio <= ahora) {
        err(`El pick "${p.id}" es nuevo pero su partido ya empezó (${p.inicio}). Un pick se publica antes del partido.`);
      }
    }
  }

  // Campos opcionales del archivo: fechas con formato AAAA-MM-DD.
  const esFecha = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
  if (datos.historialDesde !== undefined && !esFecha(datos.historialDesde)) {
    err('"historialDesde" debe ser una fecha como "2026-12-10".');
  }
  if (datos.basquetEnLaManana !== undefined && !(Array.isArray(datos.basquetEnLaManana) && datos.basquetEnLaManana.every(esFecha))) {
    err('"basquetEnLaManana" debe ser una lista de fechas como ["2026-12-13"].');
  }

  return { errores, avisos };
}

function leerAnteriorDeGit(ruta) {
  try {
    const texto = execFileSync('git', ['show', `HEAD:${ruta.replace(/\\/g, '/')}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    return JSON.parse(texto);
  } catch {
    return null;
  }
}

function principal() {
  const args = process.argv.slice(2);
  const iAnt = args.indexOf('--anterior');
  let rutaAnterior = null;
  if (iAnt !== -1) {
    rutaAnterior = args[iAnt + 1];
    args.splice(iAnt, 2);
  }
  const ruta = args[0] ?? 'datos/picks.json';

  let datos;
  try {
    datos = JSON.parse(readFileSync(ruta, 'utf8'));
  } catch (e) {
    console.error(`ERROR: no se pudo leer ${ruta}: ${e.message}`);
    process.exit(1);
  }
  const anterior = rutaAnterior ? JSON.parse(readFileSync(rutaAnterior, 'utf8')) : leerAnteriorDeGit(ruta);

  const { errores, avisos } = revisar(datos, anterior);
  for (const a of avisos) console.log(`AVISO: ${a}`);
  for (const e of errores) console.log(`ERROR: ${e}`);
  const n = Array.isArray(datos.picks) ? datos.picks.length : 0;
  if (errores.length) {
    console.log(`\n✗ ${ruta}: ${errores.length} error(es). No se debe publicar.`);
    process.exit(1);
  }
  console.log(`\n✓ ${ruta}: ${n} pick(s), todo en orden${anterior ? ' (comparado con la versión publicada)' : ''}.`);
}

if (process.argv[1]?.endsWith('revisar.mjs')) {
  principal();
}
