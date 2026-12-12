// Servidor local SOLO para probar la app en la computadora.
// Sirve los picks moviendo las fechas para que el último día del archivo sea "hoy".
// Casos: /modo/normal, /modo/sin-basquet, /modo/manana (básquet se publica en la mañana), /modo/vacio, /modo/caido (simula sin internet),
// /modo/real (el archivo real datos/picks.json, con su último día movido a hoy).
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';

const PUERTO = 8787;
let modo = 'normal';
const dia = (desfase) => new Date(Date.now() - 5 * 3600e3 + desfase * 86400e3).toISOString().slice(0, 10);

createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', '*');
  if (req.method === 'OPTIONS') return res.end();
  const url = new URL(req.url, 'http://x');
  if (url.pathname.startsWith('/modo/')) {
    modo = url.pathname.slice(6);
    return res.end(`modo = ${modo}`);
  }
  if (url.pathname !== '/picks.json') { res.statusCode = 404; return res.end(); }
  if (modo === 'caido') { res.statusCode = 503; return res.end(); }
  const archivo = modo === 'real' || modo === 'manana' ? '../datos/picks.json' : '../datos/ejemplo-picks.json';
  const datos = JSON.parse(readFileSync(new URL(archivo, import.meta.url), 'utf8'));
  // Mueve todas las fechas para que el último día del archivo sea "hoy".
  const ultimo = datos.picks.map((p) => p.inicio.slice(0, 10)).sort().at(-1);
  if (ultimo) {
    const desfase = Math.round((Date.parse(dia(0)) - Date.parse(ultimo)) / 86400e3);
    const mover = (d) => new Date(Date.parse(d) + desfase * 86400e3).toISOString().slice(0, 10);
    for (const p of datos.picks) p.inicio = mover(p.inicio.slice(0, 10)) + p.inicio.slice(10);
  }
  if (modo === 'sin-basquet') datos.picks = datos.picks.filter((p) => !(p.deporte === 'basquet' && p.inicio.startsWith(dia(0))));
  if (modo === 'vacio') datos.picks = datos.picks.filter((p) => !p.inicio.startsWith(dia(0)));
  if (modo === 'manana') {
    datos.picks = datos.picks.filter((p) => !(p.deporte === 'basquet' && p.inicio.startsWith(dia(0))));
    datos.basquetEnLaManana = [dia(0)];
  }
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(datos));
}).listen(PUERTO, () => console.log(`Picks de prueba en http://localhost:${PUERTO}/picks.json`));
