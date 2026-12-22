// Promo "Premium gratis para todos" (config/promo). Las reglas la abren y la cierran solas con la hora del servidor.
//   node herramientas/firebase/promo.mjs ver
//   node herramientas/firebase/promo.mjs navidad       (26/12/2026 completo, hora de Ecuador)
//   node herramientas/firebase/promo.mjs prueba 10     (abre YA por 10 minutos: reemplaza a la programada)
//   node herramientas/firebase/promo.mjs apagar
import { baseDeDatos, enEcuador } from './comun.mjs';

const ref = baseDeDatos().doc('config/promo');
const [orden, valor] = process.argv.slice(2);

if (orden === 'navidad') {
  await ref.set({
    activo: true,
    inicio: new Date('2026-12-26T05:00:00Z'),
    fin: new Date('2026-12-27T05:00:00Z'),
    titulo: 'Regalo de Navidad',
    mensaje: 'Hoy todos los picks están abiertos. ¡Feliz Navidad de parte del equipo de Veredicto!',
  });
} else if (orden === 'prueba') {
  const minutos = Number(valor);
  if (!(minutos > 0 && minutos <= 30)) throw new Error('Di cuántos minutos (1 a 30).');
  await ref.set({
    activo: true,
    prueba: true,
    inicio: new Date(),
    fin: new Date(Date.now() + minutos * 60_000),
    titulo: 'Prueba',
    mensaje: 'Todos los picks están abiertos por unos minutos.',
  });
} else if (orden === 'apagar') {
  await ref.set({ activo: false }, { merge: true });
} else if (orden !== 'ver') {
  throw new Error('Usa: ver | navidad | prueba MINUTOS | apagar');
}

const d = (await ref.get()).data();
if (!d) console.log('No hay ninguna promo.');
else console.log(`${d.activo ? 'ACTIVA' : 'APAGADA'} · ${d.titulo} · de ${enEcuador(d.inicio.toDate())} a ${enEcuador(d.fin.toDate())} (hora de Ecuador)`);
process.exit(0);
