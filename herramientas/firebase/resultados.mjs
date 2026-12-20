// Marca los resultados de un día, en el orden en que se cargaron sus picks (gratis primero, luego Premium).
//   node herramientas/firebase/resultados.mjs 2026-12-20 ganado,ganado,perdido,pendiente,anulado,ganado
// Opcional, el texto de cada uno separado por "|" (vacío = no cambia):
//   ... --textos "Terminó 2-1|Terminó 1-1||"
import { leerPicks, guardarPicks, revisar } from './dia.mjs';
import { subir } from './subir.mjs';

const ESTADO = { ganado: 'acertado', acertado: 'acertado', perdido: 'fallado', fallado: 'fallado', anulado: 'anulado', pendiente: 'pendiente' };
const [fecha, lista] = process.argv.slice(2);
const i = process.argv.indexOf('--textos');
const textos = i > 0 ? process.argv[i + 1].split('|') : [];
if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha ?? '') || !lista) {
  console.log('Uso: node herramientas/firebase/resultados.mjs AAAA-MM-DD ganado,perdido,...');
  process.exit(1);
}
const d = leerPicks();
const delDia = d.picks.filter((p) => p.inicio.startsWith(fecha) && !p.ocultoEnHistorial);
const estados = lista.split(',').map((s) => s.trim().toLowerCase());
if (estados.length !== delDia.length) throw new Error(`El ${fecha} tiene ${delDia.length} picks y diste ${estados.length} resultados.`);
estados.forEach((s, n) => {
  if (!ESTADO[s]) throw new Error(`Resultado no válido: "${s}" (usa ganado, perdido, anulado o pendiente).`);
  delDia[n].estado = ESTADO[s];
  if (textos[n]?.trim()) delDia[n].resultado = textos[n].trim();
});
guardarPicks(d);
revisar();
await subir(fecha);
for (const p of delDia) console.log(`  ${p.estado.padEnd(9)} ${p.partido} · ${p.pick}${p.resultado ? ' · ' + p.resultado : ''}`);
console.log(`✓ Resultados del ${fecha} en Firebase.`);
