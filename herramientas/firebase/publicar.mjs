// Carga los picks de un día desde el JSON diario y los sube a Firebase.
//   node herramientas/firebase/publicar.mjs "C:\Users\Admin\Downloads\Veredicto picks 2026-12-21.json"
//   ... --agregar   suma a un día ya cargado los picks nuevos del archivo (los que ya estaban no se tocan)
// Nadie los ve antes de las 00:00 de ese día: lo controlan las reglas de Firebase.
import { readFileSync } from 'node:fs';
import { leerPicks, guardarPicks, picksDelJson, revisar } from './dia.mjs';
import { subir } from './subir.mjs';

const ruta = process.argv[2];
const agregar = process.argv.includes('--agregar');
if (!ruta) {
  console.log('Uso: node herramientas/firebase/publicar.mjs "archivo del día.json"');
  process.exit(1);
}
const dia = JSON.parse(readFileSync(ruta, 'utf8'));
if (!/^\d{4}-\d{2}-\d{2}$/.test(dia.fecha ?? '')) throw new Error('El archivo no tiene "fecha" AAAA-MM-DD.');
const d = leerPicks();
const delDia = d.picks.filter((p) => p.inicio.startsWith(dia.fecha));
if (delDia.length && !agregar) throw new Error(`Ya hay picks del ${dia.fecha} en datos/picks.json.`);
let nuevos;
if (delDia.length) {
  const mismo = (a, b) => a.partido === b.partido && a.pick === b.pick && a.tipo === b.tipo;
  const todos = picksDelJson(dia, d.picks.filter((p) => !delDia.includes(p)));
  const falta = delDia.find((p) => !p.ocultoEnHistorial && !todos.some((x) => mismo(x, p)));
  if (falta) throw new Error(`El archivo ya no trae "${falta.partido} · ${falta.pick}". Para cambiar un pick, usa reemplazar.mjs.`);
  nuevos = todos.filter((x) => !delDia.some((p) => mismo(x, p)));
  if (!nuevos.length) throw new Error('No hay picks nuevos que agregar.');
  const tarde = nuevos.find((p) => Date.parse(`${p.inicio}:00-05:00`) <= Date.now());
  if (tarde) throw new Error(`${tarde.partido} ya empezó: no se agrega.`);
} else nuevos = picksDelJson(dia, d.picks);
d.picks.push(...nuevos);
guardarPicks(d);
revisar();
await subir(dia.fecha);
for (const p of nuevos) console.log(`  ${p.inicio.slice(11)} ${p.tipo.padEnd(7)} ${p.partido} · ${p.pick} · ${p.probabilidad}% · ${p.cuotaVista}`);
console.log(`✓ ${nuevos.length} picks del ${dia.fecha} en Firebase. Se ven desde las 00:00.`);
