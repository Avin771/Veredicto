// Trae a datos/picks.json lo que se marcó desde la web (pantalla "Marcar resultados").
// subir.mjs lo corre solo antes de subir, para que nunca se borre una marca hecha en la web.
//   node herramientas/firebase/traer.mjs
// Solo cuenta lo marcado en la web (los picks que llevan "marcadoEn"); lo demás lo manda picks.json.
import { baseDeDatos } from './comun.mjs';
import { leerPicks, guardarPicks } from './dia.mjs';

/** Cómo va cada pick de una combinada. */
const estados = (p) => JSON.stringify((p.combinada?.selecciones ?? []).map((s) => [s.estado ?? 'pendiente', s.marcador?.local, s.marcador?.visita]));

export async function traer() {
  const db = baseDeDatos();
  const [publicos, premium] = await Promise.all([db.collection('picks_publicos').get(), db.collection('picks_premium').get()]);
  const marcas = new Map();
  for (const d of [...publicos.docs, ...premium.docs]) {
    const datos = d.data();
    for (const p of [...(datos.gratis ?? []), ...(datos.resultados ?? []), ...(datos.premium ?? [])]) {
      if (typeof p?.marcadoEn !== 'number') continue;
      const antes = marcas.get(p.id);
      if (!antes || antes.marcadoEn < p.marcadoEn) marcas.set(p.id, p);
    }
  }
  const archivo = leerPicks();
  const cambios = [];
  for (const p of archivo.picks) {
    const m = marcas.get(p.id);
    const igual = m && m.estado === p.estado && (m.resultado ?? '') === (p.resultado ?? '') && JSON.stringify(m.marcador ?? null) === JSON.stringify(p.marcador ?? null) && (m.conteo ?? null) === (p.conteo ?? null) && estados(m) === estados(p);
    if (!m || igual) continue;
    cambios.push(`${p.id}: ${p.estado} → ${m.estado}${m.resultado ? ` (${m.resultado})` : ''}`);
    p.estado = m.estado;
    if (p.combinada && m.combinada) p.combinada = m.combinada;
    if (m.resultado) p.resultado = m.resultado;
    else delete p.resultado;
    if (m.marcador) p.marcador = { local: m.marcador.local, visita: m.marcador.visita };
    else delete p.marcador;
    if (typeof m.conteo === 'number') p.conteo = m.conteo;
    else delete p.conteo;
  }
  if (cambios.length) guardarPicks(archivo);
  return cambios;
}

if (import.meta.url === `file:///${process.argv[1].replaceAll('\\', '/')}`) {
  const cambios = await traer();
  console.log(cambios.length ? `✓ Traje ${cambios.length} marca(s) de la web:\n  ${cambios.join('\n  ')}` : '✓ No hay marcas nuevas de la web.');
}
