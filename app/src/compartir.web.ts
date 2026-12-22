// Web: la imagen se dibuja en el navegador (sin servidor) y se comparte o se descarga.
import { DIRECCION, PIE, textoDeTarjeta, type TarjetaDia } from './logica/compartir';

export const sePuedeGuardar = true;
export const conImagen = true;

const ANCHO = 1080;
const LIMA = '#C6F24E';
const ROJO = '#FF7A7A';

async function dibujar(t: TarjetaDia): Promise<Blob> {
  try {
    await Promise.all([document.fonts.load('700 40px SpaceGrotesk_700Bold'), document.fonts.load('40px Inter_400Regular'), document.fonts.load('40px Inter_600SemiBold')]);
  } catch {
    /* sin las letras de la app se usa la del sistema */
  }
  // Cada línea puede ocupar dos renglones; se mide antes de dibujar.
  const medir = document.createElement('canvas').getContext('2d')!;
  medir.font = '38px Inter_400Regular, sans-serif';
  const max = ANCHO - 160 - 70;
  const renglones = t.lineas.map((l) => partir(medir, l.texto, max));
  const alto = 520 + renglones.reduce((s, r) => s + r.length * 50 + 36, 0) + 190;
  const c = document.createElement('canvas');
  c.width = ANCHO;
  c.height = alto;
  const g = c.getContext('2d')!;
  const fondo = g.createLinearGradient(0, 0, ANCHO * 0.4, alto);
  fondo.addColorStop(0, '#18222F');
  fondo.addColorStop(1, '#0F1722');
  g.fillStyle = fondo;
  g.fillRect(0, 0, ANCHO, alto);

  // Logo: visto bueno oscuro sobre cuadrado lima.
  const m = 80;
  g.fillStyle = LIMA;
  g.beginPath();
  g.roundRect(m, m, 76, 76, 20);
  g.fill();
  g.strokeStyle = '#0F1722';
  g.lineWidth = 10;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(m + 19, m + 24);
  g.lineTo(m + 36, m + 54);
  g.lineTo(m + 58, m + 20);
  g.stroke();
  g.fillStyle = '#F2F5F9';
  g.font = '700 46px SpaceGrotesk_700Bold, sans-serif';
  g.textBaseline = 'middle';
  g.fillText('Veredicto', m + 100, m + 40);
  g.fillStyle = '#A8B6C8';
  g.font = '34px Inter_400Regular, sans-serif';
  g.textAlign = 'right';
  g.fillText(t.fecha, ANCHO - m, m + 40);
  g.textAlign = 'left';

  g.fillStyle = LIMA;
  g.font = '700 170px SpaceGrotesk_700Bold, sans-serif';
  g.textBaseline = 'alphabetic';
  g.fillText(t.titular, m - 6, 390);

  let y = 500;
  t.lineas.forEach((l, i) => {
    g.fillStyle = l.acerto ? LIMA : ROJO;
    g.font = '700 44px Inter_600SemiBold, sans-serif';
    g.fillText(l.acerto ? '✓' : '✗', m, y);
    g.fillStyle = '#F2F5F9';
    g.font = '38px Inter_400Regular, sans-serif';
    for (const r of renglones[i]) {
      g.fillText(r, m + 70, y);
      y += 50;
    }
    y += 36;
  });

  g.fillStyle = '#A8B6C8';
  g.font = '32px Inter_400Regular, sans-serif';
  g.fillText(PIE, m, alto - 120);
  g.fillStyle = LIMA;
  g.fillText(DIRECCION.replace('https://', ''), m, alto - 72);

  return new Promise((ok, mal) => c.toBlob((b) => (b ? ok(b) : mal(new Error('sin imagen'))), 'image/png'));
}

/** Parte el texto en hasta dos renglones; si aún sobra, termina en "…". */
function partir(g: CanvasRenderingContext2D, texto: string, max: number): string[] {
  const palabras = texto.split(' ');
  const r: string[] = [''];
  for (const w of palabras) {
    const prueba = r[r.length - 1] ? `${r[r.length - 1]} ${w}` : w;
    if (g.measureText(prueba).width <= max || !r[r.length - 1]) r[r.length - 1] = prueba;
    else if (r.length < 2) r.push(w);
    else {
      r[1] = `${r[1]} ${w}`;
    }
  }
  if (r[1] && g.measureText(r[1]).width > max) {
    let s = r[1];
    while (s.length > 4 && g.measureText(s + '…').width > max) s = s.slice(0, -1);
    r[1] = s + '…';
  }
  return r;
}

const nombre = (t: TarjetaDia) => `veredicto-${t.fecha.toLowerCase().replace(/\s+/g, '-')}.png`;

function descargar(b: Blob, archivo: string) {
  const url = URL.createObjectURL(b);
  const a = document.createElement('a');
  a.href = url;
  a.download = archivo;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

/** Comparte la imagen (WhatsApp, Instagram…). Si el navegador no puede, comparte el texto o la descarga. */
export async function compartirTarjeta(t: TarjetaDia, _vista?: unknown): Promise<string | null> {
  try {
    const b = await dibujar(t);
    const archivo = new File([b], nombre(t), { type: 'image/png' });
    if (navigator.canShare?.({ files: [archivo] })) {
      await navigator.share({ files: [archivo] });
      return null;
    }
    if (navigator.share) {
      await navigator.share({ text: textoDeTarjeta(t) });
      return null;
    }
    descargar(b, nombre(t));
    return 'Este navegador no comparte imágenes: la guardamos en tus descargas.';
  } catch (e) {
    if (e instanceof Error && e.name === 'AbortError') return null; // cerró el menú
    return 'No se pudo compartir. Prueba con "Guardar".';
  }
}

export async function guardarTarjeta(t: TarjetaDia): Promise<string | null> {
  try {
    descargar(await dibujar(t), nombre(t));
    return 'Imagen guardada en tus descargas.';
  } catch {
    return 'No se pudo guardar la imagen.';
  }
}
