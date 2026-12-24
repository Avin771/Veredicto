import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ahoraEcuador, hoyEcuador, nombreDia, momentoLegible } from '../src/logica/fechas.ts';
import {
  leerArchivo, gratisDeHoy, premiumDeHoy, resumen, historialPorDia, cuotaBajoMinima, textoBannerPremium, picksDelHistorial, basquetEnLaManana,
} from '../src/logica/picks.ts';

const texto = readFileSync(new URL('../../datos/ejemplo-picks.json', import.meta.url), 'utf8');
const archivo = leerArchivo(texto)!;

test('hora de Ecuador: a las 04:59 UTC todavía es el día anterior', () => {
  assert.equal(hoyEcuador(new Date('2026-12-09T04:59:00Z')), '2026-12-08');
  assert.equal(hoyEcuador(new Date('2026-12-09T05:00:00Z')), '2026-12-09'); // 00:00 en Ecuador
  assert.equal(ahoraEcuador(new Date('2026-12-09T20:00:00Z')), '2026-12-09T15:00');
});

test('nombres de días en español', () => {
  assert.equal(nombreDia('2026-12-09'), 'Miércoles 9 dic');
  assert.equal(nombreDia('2027-01-03'), 'Domingo 3 ene');
  assert.equal(momentoLegible(Date.parse('2026-12-09T04:40:00Z')), 'martes 8 dic, 23:40');
});

test('lee el archivo de ejemplo completo', () => {
  assert.equal(archivo.picks.length, 8);
  assert.equal(archivo.premiumDesbloqueado, true);
});

test('un archivo roto no rompe la app', () => {
  assert.equal(leerArchivo('esto no es json'), null);
  assert.equal(leerArchivo('{"sin":"picks"}'), null);
});

test('un pick mal escrito se ignora y los demás se muestran', () => {
  const datos = JSON.parse(texto);
  datos.picks[0].probabilidad = '70%';
  assert.equal(leerArchivo(JSON.stringify(datos))!.picks.length, 7);
});

test('hoy: un gratis de fútbol y uno de básquet', () => {
  const g = gratisDeHoy(archivo.picks, '2026-12-09');
  assert.equal(g.futbol[0].pick, 'Gana Southampton');
  assert.equal(g.basquet[0].pick, 'Menos de 174.5 puntos');
  assert.equal(premiumDeHoy(archivo.picks, '2026-12-09').length, 3);
});

test('día sin picks de un deporte o sin ninguno', () => {
  const sinBasquet = archivo.picks.filter((p) => p.deporte !== 'basquet');
  assert.equal(gratisDeHoy(sinBasquet, '2026-12-09').basquet.length, 0);
  assert.deepEqual(gratisDeHoy(archivo.picks, '2026-12-20'), { futbol: [], basquet: [], hockey: [], americano: [] });
  assert.equal(premiumDeHoy(archivo.picks, '2026-12-20').length, 0);
});

test('antes de las 00:00 los picks de mañana no se ven', () => {
  // 8 dic a las 23:00: los picks del 9 ya están en el archivo pero no se muestran.
  const hoy = '2026-12-08';
  assert.equal(gratisDeHoy(archivo.picks, hoy).futbol[0].id, '2026-12-08-ejemplo-acertado');
  const r = resumen(archivo.picks, hoy);
  assert.equal(r.pendientes, 0);
  assert.ok(historialPorDia(archivo.picks, hoy).every((d) => d.dia <= hoy));
});

test('historial honesto: anulados no cuentan para el porcentaje', () => {
  const r = resumen(archivo.picks, '2026-12-09');
  assert.deepEqual(r, { acertados: 1, fallados: 1, pendientes: 5, anulados: 1, porcentaje: 50 });
  assert.equal(resumen([], '2026-12-09').porcentaje, null);
});

test('historial ordenado del día más reciente al más antiguo', () => {
  const dias = historialPorDia(archivo.picks, '2026-12-09').map((d) => d.dia);
  assert.deepEqual(dias, ['2026-12-09', '2026-12-08', '2026-12-07']);
});

test('los picks reales del 9/12 se leen completos', () => {
  const real = leerArchivo(readFileSync(new URL('../../datos/picks.json', import.meta.url), 'utf8'))!;
  assert.ok(real.picks.length >= 5);
  const g = gratisDeHoy(real.picks, '2026-12-09');
  assert.equal(g.futbol[0].pick, 'Más de 9.5 córners');
  assert.deepEqual(g.futbol[0].esperado, { valor: '10.5', texto: 'Córners esperados' });
  assert.equal(g.futbol[0].probabilidadMercado, undefined);
  assert.equal(g.basquet[0].pick, 'Menos de 174.5 puntos');
  // Premium: del más probable al menos probable.
  assert.deepEqual(premiumDeHoy(real.picks, '2026-12-09').map((p) => p.probabilidad), [70, 68, 60]);
  // El 8/12 a las 23:59 todavía no se ve nada.
  assert.deepEqual(gratisDeHoy(real.picks, '2026-12-08'), { futbol: [], basquet: [], hockey: [], americano: [] });
});

test('el más probable del día sale de la probabilidad, no de un partido fijo', () => {
  const real = leerArchivo(readFileSync(new URL('../../datos/picks.json', import.meta.url), 'utf8'))!;
  const primero = (picks: typeof real.picks) => premiumDeHoy(picks, '2026-12-09')[0].pick;
  assert.equal(primero(real.picks), 'Gana Southampton'); // 70%

  // Si Granada sube a 75%, pasa a ser el destacado.
  const cambiados = real.picks.map((p) => (p.pick === 'Gana Granada' ? { ...p, probabilidad: 75 } : p));
  assert.equal(primero(cambiados), 'Gana Granada');

  // Empate: queda el orden del archivo, aunque el otro empiece antes.
  const empate = real.picks.map((p) =>
    p.pick === 'Gana Granada' ? { ...p, probabilidad: 70, inicio: '2026-12-09T13:00' } : p,
  );
  assert.equal(primero(empate), 'Gana Southampton');

  // Con un solo Premium, ese es el destacado.
  const uno = real.picks.filter((p) => p.tipo === 'gratis' || p.pick === 'Gana Granada');
  assert.deepEqual(premiumDeHoy(uno, '2026-12-09').map((p) => p.pick), ['Gana Granada']);
});

test('10/12: 2 gratis y 4 Premium ordenados por probabilidad', () => {
  const real = leerArchivo(readFileSync(new URL('../../datos/picks.json', import.meta.url), 'utf8'))!;
  const g = gratisDeHoy(real.picks, '2026-12-10');
  assert.equal(g.futbol[0].pick, 'Más de 8.5 córners');
  assert.equal(g.basquet[0].pick, 'Franz Wagner: más de 24.5 puntos');
  const premium = premiumDeHoy(real.picks, '2026-12-10');
  assert.deepEqual(premium.map((p) => p.probabilidad), [65, 63, 60, 60]);
  assert.equal(premium[0].partido, 'Jagiellonia vs Crystal Palace');
  // Empate a 60% y misma hora: queda el orden del archivo (Gilgeous-Alexander antes que McCain).
  assert.ok(premium[2].pick.startsWith('Shai'));
  assert.equal(textoBannerPremium(premium), '4 picks, de mayor a menor probabilidad');
});

test('texto del banner en singular y plural', () => {
  const real = leerArchivo(readFileSync(new URL('../../datos/picks.json', import.meta.url), 'utf8'))!;
  const premium = premiumDeHoy(real.picks, '2026-12-10');
  assert.equal(textoBannerPremium(premium.slice(0, 1)), '1 pick de fútbol hoy');
  assert.equal(textoBannerPremium(premium.slice(0, 3)), '3 picks, de mayor a menor probabilidad');
});

test('13/12: se ven los gratis de fútbol no ocultos y Crystal Palace va destacado', () => {
  const real = leerArchivo(readFileSync(new URL('../../datos/picks.json', import.meta.url), 'utf8'))!;
  const g = gratisDeHoy(real.picks, '2026-12-13');
  assert.deepEqual(g.futbol.map((p) => p.partido), ['Deportivo vs Athletic', 'Lazio vs Roma']);
  const futbol = premiumDeHoy(real.picks, '2026-12-13').filter((p) => p.deporte === 'futbol');
  assert.deepEqual(futbol.map((p) => p.partido), ['Crystal Palace vs Manchester United', 'Atlético de Madrid vs Valencia']);
  assert.equal(textoBannerPremium(futbol), '2 picks de fútbol hoy, de mayor a menor probabilidad');
});

test('el Historial empieza en historialDesde sin borrar los días anteriores', () => {
  const real = leerArchivo(readFileSync(new URL('../../datos/picks.json', import.meta.url), 'utf8'))!;
  assert.equal(real.historialDesde, '2026-12-10');
  const lista = picksDelHistorial(real);
  assert.ok(lista.every((p) => p.inicio >= '2026-12-10'));
  assert.ok(real.picks.some((p) => p.inicio.startsWith('2026-12-09')));
  const r = resumen(lista, '2026-12-12');
  assert.equal(r.acertados, 7);
  assert.equal(r.fallados, 5);
  // Sin historialDesde se ven todos, menos los ocultos.
  assert.equal(picksDelHistorial({ ...real, historialDesde: undefined }).length, real.picks.filter((p) => !p.ocultoEnHistorial).length);
});

test('los picks ocultos siguen en el archivo pero no cuentan en el Historial', () => {
  const real = leerArchivo(readFileSync(new URL('../../datos/picks.json', import.meta.url), 'utf8'))!;
  const domingo = (picks: typeof real.picks) => picks.filter((p) => p.inicio.startsWith('2026-12-13'));
  assert.equal(domingo(real.picks).length, 8);
  assert.equal(domingo(picksDelHistorial(real)).length, 5);
  const r = resumen(picksDelHistorial(real).filter((p) => p.inicio < '2026-12-14'), '2026-12-13');
  assert.deepEqual([r.acertados, r.fallados, r.porcentaje], [12, 5, 71]);
});

test('14/12: se ve el hockey y el fútbol retirado sigue en el archivo', () => {
  const real = leerArchivo(readFileSync(new URL('../../datos/picks.json', import.meta.url), 'utf8'))!;
  const g = gratisDeHoy(real.picks, '2026-12-14');
  assert.deepEqual([g.futbol.length, g.basquet.length, g.hockey.length], [0, 0, 1]);
  const premium = premiumDeHoy(real.picks, '2026-12-14');
  assert.deepEqual(premium.map((p) => p.probabilidad), [68, 62]);
  assert.equal(textoBannerPremium(premium), '2 picks de NHL hoy, de mayor a menor probabilidad');
  assert.equal(real.picks.filter((p) => p.inicio.startsWith('2026-12-14') && p.deporte === 'futbol').length, 3);
});

test('básquet en la mañana: se lee del archivo y se ignora lo mal escrito', () => {
  const a = leerArchivo(JSON.stringify({ picks: [], basquetEnLaManana: ['2026-12-13', 'mañana', 5] }))!;
  assert.deepEqual(a.basquetEnLaManana, ['2026-12-13']);
  assert.ok(basquetEnLaManana(a, '2026-12-13'));
  assert.ok(!basquetEnLaManana(a, '2026-12-12'));
  assert.deepEqual(leerArchivo(JSON.stringify({ picks: [] }))!.basquetEnLaManana, []);
});

test('historial del 9/12: 1 acertado y 4 fallados', () => {
  const real = leerArchivo(readFileSync(new URL('../../datos/picks.json', import.meta.url), 'utf8'))!;
  const nueve = real.picks.filter((p) => p.inicio.startsWith('2026-12-09'));
  assert.deepEqual(resumen(nueve, '2026-12-10'), { acertados: 1, fallados: 4, pendientes: 0, anulados: 0, porcentaje: 20 });
  assert.ok(nueve.every((p) => p.resultado?.startsWith('Terminó')));
});

test('detecta cuota vista bajo la mínima', () => {
  const arsenal = archivo.picks.find((p) => p.id === '2026-12-09-arsenal-real-madrid')!;
  const southampton = archivo.picks.find((p) => p.id === '2026-12-09-southampton-burnley')!;
  assert.equal(cuotaBajoMinima(arsenal), true);
  assert.equal(cuotaBajoMinima(southampton), false);
});
