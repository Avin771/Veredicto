// Cambia un pick ya publicado por otro, antes de que empiece el partido. Solo por decisión de Iván:
// el pick que sale tiene que estar anotado en REEMPLAZADOS (herramientas/revisar.mjs).
//   node herramientas/firebase/reemplazar.mjs ID_QUE_SALE "archivo nuevo del día.json"
import { readFileSync } from 'node:fs';
import { leerPicks, guardarPicks, picksDelJson, revisar } from './dia.mjs';
import { subir } from './subir.mjs';

const [, , sale, ruta] = process.argv;
if (!sale || !ruta) throw new Error('Uso: reemplazar.mjs ID_QUE_SALE "archivo.json"');
const dia = JSON.parse(readFileSync(ruta, 'utf8'));
const d = leerPicks();
const i = d.picks.findIndex((p) => p.id === sale);
if (i < 0) throw new Error(`No existe el pick ${sale}.`);
const viejo = d.picks[i];
if (!viejo.inicio.startsWith(dia.fecha)) throw new Error('El pick y el archivo son de días distintos.');
if (viejo.estado !== 'pendiente' || Date.parse(`${viejo.inicio}:00-05:00`) <= Date.now()) throw new Error('Ese partido ya empezó o ya está marcado: no se cambia.');
const delDia = d.picks.filter((p) => p.inicio.startsWith(dia.fecha));
const entran = picksDelJson(dia, []).filter((p) => !delDia.some((x) => x.partido === p.partido && x.pick === p.pick));
if (entran.length !== 1 || entran[0].tipo !== viejo.tipo) throw new Error(`Se esperaba 1 pick nuevo ${viejo.tipo} y hay ${entran.length}.`);
if (Date.parse(`${entran[0].inicio}:00-05:00`) <= Date.now()) throw new Error('El partido nuevo ya empezó.');
// El pick extra del día (el 2.º Premium por probabilidad) puede cambiar con el reemplazo.
d.picks[i] = entran[0];
guardarPicks(d);
revisar();
await subir(dia.fecha);
console.log(`✓ Sale: ${viejo.partido} · ${viejo.pick}\n✓ Entra: ${entran[0].inicio.slice(11)} ${entran[0].partido} · ${entran[0].pick}`);
