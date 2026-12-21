// Sube a Firebase todo lo de datos/picks.json, repartido por día.
// Se puede correr cuantas veces se quiera: siempre deja Firebase igual al archivo.
// Antes trae al archivo lo que se marcó desde la web, para no borrarlo.
//   node herramientas/firebase/subir.mjs            → sube todos los días
//   node herramientas/firebase/subir.mjs 2026-12-21 → solo ese día
import { readFileSync } from 'node:fs';
import { leerArchivo } from '../../app/src/logica/picks.ts';
import { repartir, publicoAFirebase, premiumAFirebase, extraAFirebase } from '../../app/src/logica/nube.ts';
import { baseDeDatos, RAIZ } from './comun.mjs';
import { traer } from './traer.mjs';

export async function subir(soloDia) {
  const traidas = await traer();
  if (traidas.length) console.log(`Traje ${traidas.length} marca(s) de la web a datos/picks.json:\n  ${traidas.join('\n  ')}`);
  const archivo = leerArchivo(readFileSync(new URL('datos/picks.json', RAIZ), 'utf8'));
  if (!archivo) throw new Error('datos/picks.json no se pudo leer.');
  const dias = repartir(archivo);
  const db = baseDeDatos();
  const lote = db.batch();
  let n = 0;
  for (const [dia, { publico, premium }] of dias) {
    if (soloDia && dia !== soloDia) continue;
    lote.set(db.doc(`picks_publicos/${dia}`), publicoAFirebase(publico));
    lote.set(db.doc(`picks_premium/${dia}`), premiumAFirebase(premium));
    lote.set(db.doc(`picks_extra/${dia}`), extraAFirebase(premium));
    n++;
  }
  if (soloDia && n === 0) throw new Error(`No hay picks del ${soloDia} en datos/picks.json.`);
  await lote.commit();
  return n;
}

if (import.meta.url === `file:///${process.argv[1].replaceAll('\\', '/')}`) {
  const n = await subir(process.argv[2]);
  console.log(`✓ Firebase actualizado: ${n} día(s).`);
}
