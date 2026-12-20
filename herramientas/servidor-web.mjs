// Sirve la web ya generada (app/dist) en http://localhost:8090, como lo hará Firebase Hosting.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const RAIZ = new URL('../app/dist/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.ico': 'image/x-icon', '.ttf': 'font/ttf', '.css': 'text/css' };

createServer(async (pedido, respuesta) => {
  let ruta = normalize(decodeURIComponent(new URL(pedido.url, 'http://x').pathname)).replace(/^[\\/]+/, '');
  if (ruta.includes('..')) return respuesta.writeHead(400).end();
  const intentos = [ruta, `${ruta}.html`, 'index.html'].filter(Boolean);
  for (const r of intentos) {
    try {
      const datos = await readFile(join(RAIZ, r));
      respuesta.writeHead(200, { 'Content-Type': TIPOS[extname(r)] ?? 'application/octet-stream' });
      return respuesta.end(datos);
    } catch {}
  }
  respuesta.writeHead(404).end();
}).listen(8090, () => console.log('Web en http://localhost:8090'));
