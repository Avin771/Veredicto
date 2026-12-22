// Con LENTO=1 (puerto 8091) imita un navegador que no deja cargar el archivo de Google para entrar, como el de Instagram.
// Sirve la web ya generada (app/dist) en http://localhost:8090, como lo hará Firebase Hosting.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const RAIZ = new URL('../app/dist/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.ico': 'image/x-icon', '.ttf': 'font/ttf', '.css': 'text/css' };

const LENTO = process.env.LENTO === '1';
const PUERTO = LENTO ? 8091 : 8090;
// El archivo de Google se pide a una ruta que nunca contesta.
const TRAMPA = `<script>const p = Object.getOwnPropertyDescriptor(HTMLScriptElement.prototype, 'src'); Object.defineProperty(HTMLScriptElement.prototype, 'src', { ...p, set(v) { p.set.call(this, String(v).includes('apis.google.com') ? '/nunca' : v); } }); const s = Element.prototype.setAttribute; Element.prototype.setAttribute = function (k, v) { return s.call(this, k, this.tagName === 'SCRIPT' && k === 'src' && String(v).includes('apis.google.com') ? '/nunca' : v); };</script>`;

createServer(async (pedido, respuesta) => {
  let ruta = normalize(decodeURIComponent(new URL(pedido.url, 'http://x').pathname)).replace(/^[\\/]+/, '');
  if (LENTO && ruta === 'nunca') return;
  if (ruta.includes('..')) return respuesta.writeHead(400).end();
  const intentos = [ruta, `${ruta}.html`, 'index.html'].filter(Boolean);
  for (const r of intentos) {
    try {
      let datos = await readFile(join(RAIZ, r));
      if (LENTO && r === 'index.html') datos = String(datos).replace('<head>', `<head>${TRAMPA}`);
      respuesta.writeHead(200, { 'Content-Type': TIPOS[extname(r)] ?? 'application/octet-stream' });
      return respuesta.end(datos);
    } catch {}
  }
  respuesta.writeHead(404).end();
}).listen(PUERTO, () => console.log(`Web en http://localhost:${PUERTO}`));
