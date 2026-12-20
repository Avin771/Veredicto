// Carga los picks de un día desde el JSON diario y los sube a Firebase.
//   node herramientas/firebase/publicar.mjs "C:\Users\Admin\Downloads\Veredicto picks 2026-12-21.json"
// Nadie los ve antes de las 00:00 de ese día: lo controlan las reglas de Firebase.
import { readFileSync } from 'node:fs';
import { leerPicks, guardarPicks, picksDelJson, revisar } from './dia.mjs';
import { subir } from './subir.mjs';

const ruta = process.argv[2];
if (!ruta) {
  console.log('Uso: node herramientas/firebase/publicar.mjs "archivo del día.json"');
  process.exit(1);
}
const dia = JSON.parse(readFileSync(ruta, 'utf8'));
if (!/^\d{4}-\d{2}-\d{2}$/.test(dia.fecha ?? '')) throw new Error('El archivo no tiene "fecha" AAAA-MM-DD.');
const d = leerPicks();
if (d.picks.some((p) => p.inicio.startsWith(dia.fecha))) throw new Error(`Ya hay picks del ${dia.fecha} en datos/picks.json.`);
const nuevos = picksDelJson(dia, d.picks);
d.picks.push(...nuevos);
guardarPicks(d);
revisar();
await subir(dia.fecha);
for (const p of nuevos) console.log(`  ${p.inicio.slice(11)} ${p.tipo.padEnd(7)} ${p.partido} · ${p.pick} · ${p.probabilidad}% · ${p.cuotaVista}`);
console.log(`✓ ${nuevos.length} picks del ${dia.fecha} en Firebase. Se ven desde las 00:00.`);
