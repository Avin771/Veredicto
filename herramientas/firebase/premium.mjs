// Lista de Premium (quién puede ver los picks Premium y hasta cuándo).
//   node herramientas/firebase/premium.mjs agregar correo 30          (30 días desde hoy)
//   node herramientas/firebase/premium.mjs agregar correo 2027-02-15  (hasta esa fecha)
//   node herramientas/firebase/premium.mjs agregar correo permanente
//   node herramientas/firebase/premium.mjs renovar correo 30          (suma desde el vencimiento actual)
//   node herramientas/firebase/premium.mjs quitar correo
//   node herramientas/firebase/premium.mjs listar
//   node herramientas/firebase/premium.mjs fundadores archivo.txt     (un correo por línea)
// Opcional al final: --nota "Nombre" y --tipo permanente|fundador|privado|play
import { readFileSync } from 'node:fs';
import { baseDeDatos, enEcuador } from './comun.mjs';

const PERMANENTE = new Date('2100-01-01T00:00:00-05:00');
const FIN_FUNDADORES = new Date('2027-01-31T23:59:59-05:00');
const AMARILLO = '\x1b[33m', NORMAL = '\x1b[0m';

/** Fin del día (23:59:59 en Ecuador) de una fecha "AAAA-MM-DD". */
const finDelDia = (dia) => new Date(`${dia}T23:59:59-05:00`);
const hoyEcuador = () => new Date(Date.now() - 5 * 3600e3).toISOString().slice(0, 10);
const sumarDias = (dia, n) => new Date(Date.parse(`${dia}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
const diaDe = (fecha) => new Date(fecha.getTime() - 5 * 3600e3).toISOString().slice(0, 10);

function correoValido(c) {
  const correo = String(c ?? '').trim().toLowerCase();
  if (!/^[^\s@/]+@[^\s@/]+\.[^\s@/]+$/.test(correo)) throw new Error(`Correo no válido: "${c}"`);
  return correo;
}

function hastaDesde(valor, base = hoyEcuador()) {
  if (valor === 'permanente') return { hasta: PERMANENTE, tipo: 'permanente' };
  if (/^\d{4}-\d{2}-\d{2}$/.test(valor ?? '')) return { hasta: finDelDia(valor) };
  if (/^\d+$/.test(valor ?? '')) return { hasta: finDelDia(sumarDias(base, Number(valor))) };
  throw new Error('Falta cuánto tiempo: un número de días, una fecha AAAA-MM-DD o "permanente".');
}

function opciones(args) {
  const o = {};
  for (let i = 0; i < args.length; i++) if (args[i] === '--nota' || args[i] === '--tipo') o[args[i].slice(2)] = args[++i];
  if (o.tipo && !['permanente', 'fundador', 'privado', 'play'].includes(o.tipo)) throw new Error(`Tipo no válido: ${o.tipo}`);
  return o;
}

const [orden, a1, a2, ...resto] = process.argv.slice(2);
const db = baseDeDatos();
const ref = (correo) => db.doc(`premium/${correo}`);
const vence = (d) => (d.hasta.toDate() >= PERMANENTE ? 'permanente' : `vence ${enEcuador(d.hasta.toDate())}`);

if (orden === 'agregar') {
  const correo = correoValido(a1);
  const { hasta, tipo } = hastaDesde(a2);
  const o = opciones(resto);
  await ref(correo).set({ hasta, tipo: o.tipo ?? tipo ?? 'privado', ...(o.nota ? { nota: o.nota } : {}) });
  console.log(`✓ ${correo}: Premium ${hasta >= PERMANENTE ? 'permanente' : `hasta ${enEcuador(hasta)}`}.`);
} else if (orden === 'renovar') {
  const correo = correoValido(a1);
  const actual = await ref(correo).get();
  if (!actual.exists) throw new Error(`${correo} no está en la lista. Usa "agregar".`);
  const vencimiento = actual.data().hasta.toDate();
  // Si ya venció, cuenta desde hoy; si no, suma desde su vencimiento.
  const base = vencimiento > new Date() ? diaDe(vencimiento) : hoyEcuador();
  const { hasta } = hastaDesde(a2, base);
  const o = opciones(resto);
  await ref(correo).set({ hasta, ...(o.tipo ? { tipo: o.tipo } : {}), ...(o.nota ? { nota: o.nota } : {}) }, { merge: true });
  console.log(`✓ ${correo}: renovado hasta ${enEcuador(hasta)}.`);
} else if (orden === 'quitar') {
  const correo = correoValido(a1);
  await ref(correo).delete();
  console.log(`✓ ${correo}: ya no tiene Premium.`);
} else if (orden === 'listar') {
  const todos = await db.collection('premium').get();
  const ahora = new Date();
  const en3 = new Date(ahora.getTime() + 3 * 864e5);
  if (todos.empty) console.log('La lista de Premium está vacía.');
  for (const d of todos.docs.sort((x, y) => x.data().hasta.toMillis() - y.data().hasta.toMillis())) {
    const v = d.data();
    const h = v.hasta.toDate();
    const linea = `${d.id.padEnd(34)} ${(v.tipo ?? '').padEnd(10)} ${h < ahora ? 'VENCIDO ' + enEcuador(h) : vence(v)}${v.nota ? '  · ' + v.nota : ''}`;
    console.log(h >= ahora && h <= en3 ? `${AMARILLO}${linea}  ← vence pronto${NORMAL}` : linea);
  }
} else if (orden === 'fundadores') {
  const correos = [...new Set(readFileSync(a1, 'utf8').split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#')).map(correoValido))];
  const lote = db.batch();
  for (const c of correos) lote.set(ref(c), { hasta: FIN_FUNDADORES, tipo: 'fundador' }, { merge: true });
  await lote.commit();
  console.log(`✓ ${correos.length} fundador(es) con Premium hasta ${enEcuador(FIN_FUNDADORES)}.`);
} else {
  console.log(readFileSync(new URL(import.meta.url), 'utf8').split('\n').filter((l) => l.startsWith('//')).join('\n'));
}
