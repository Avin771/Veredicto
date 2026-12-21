import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { revisar } from './revisar.mjs';

const ejemplo = JSON.parse(readFileSync(new URL('../datos/ejemplo-picks.json', import.meta.url), 'utf8'));
const copia = () => structuredClone(ejemplo);
const AHORA = '2026-12-09T08:00'; // 9 dic, 8 de la mañana en Ecuador

test('el archivo de ejemplo pasa', () => {
  const { errores } = revisar(copia(), null, AHORA);
  assert.deepEqual(errores, []);
});

test('el archivo real publicado pasa', () => {
  const real = JSON.parse(readFileSync(new URL('../datos/picks.json', import.meta.url), 'utf8'));
  assert.deepEqual(revisar(real, null, '2099-01-01T00:00').errores, []);
});

test('no deja nombrar casas de apuestas', () => {
  const d = copia();
  d.picks[0].aTenerEnCuenta = ['La cuota es la más baja que leí en Ecuabet y 1xBet.'];
  assert.ok(revisar(d, null, AHORA).errores.some((e) => e.includes('casa de apuestas')));
  d.picks[0].aTenerEnCuenta = ['La cuota es la más baja que leí en las casas de apuestas.'];
  assert.deepEqual(revisar(d, null, AHORA).errores, []);
});

test('avisa cuando la cuota vista está bajo la mínima', () => {
  const { avisos } = revisar(copia(), null, AHORA);
  assert.ok(avisos.some((a) => a.includes('arsenal-real-madrid')));
});

test('no deja borrar un pick publicado', () => {
  const nuevo = copia();
  nuevo.picks = nuevo.picks.filter((p) => p.id !== '2026-12-08-ejemplo-fallado');
  const { errores } = revisar(nuevo, copia(), AHORA);
  assert.ok(errores.some((e) => e.includes('desapareció')));
});

test('no deja cambiar un resultado cerrado', () => {
  const nuevo = copia();
  nuevo.picks.find((p) => p.id === '2026-12-08-ejemplo-fallado').estado = 'acertado';
  const { errores } = revisar(nuevo, copia(), AHORA);
  assert.ok(errores.some((e) => e.includes('no se cambia')));
});

test('sí deja marcar un pendiente como acertado', () => {
  const nuevo = copia();
  nuevo.picks.find((p) => p.id === '2026-12-09-lietkabelis-roma').estado = 'acertado';
  const { errores } = revisar(nuevo, copia(), '2026-12-09T23:00');
  assert.deepEqual(errores, []);
});

test('no deja cambiar la cuota cuando el partido ya empezó', () => {
  const nuevo = copia();
  nuevo.picks.find((p) => p.id === '2026-12-09-lietkabelis-roma').cuotaVista = 2.5;
  assert.ok(revisar(nuevo, copia(), '2026-12-09T12:30').errores.some((e) => e.includes('cuotaVista')));
  // Antes del partido sí se puede corregir.
  assert.deepEqual(revisar(nuevo, copia(), '2026-12-09T08:00').errores, []);
});

test('no deja marcar resultado de un partido que no empezó', () => {
  const nuevo = copia();
  nuevo.picks.find((p) => p.id === '2026-12-09-southampton-burnley').estado = 'acertado';
  assert.ok(revisar(nuevo, null, AHORA).errores.some((e) => e.includes('todavía no empieza')));
});

test('rechaza palabras que suenan a seguro', () => {
  const nuevo = copia();
  nuevo.picks[0].porQue.push('Es un pick fijo.');
  assert.ok(revisar(nuevo, null, AHORA).errores.some((e) => e.includes('"fijo"')));
  const otro = copia();
  otro.picks[0].porQue.push('Gana 100% seguro');
  assert.ok(revisar(otro, null, AHORA).errores.length >= 1);
});

test('no confunde palabras parecidas (asegurar vs. "seguro")', () => {
  const nuevo = copia();
  nuevo.picks[0].porQue.push('Necesita ganar para asegurar el ascenso.');
  assert.deepEqual(revisar(nuevo, null, AHORA).errores, []);
});

test('máximo 1 gratis por deporte y 3 premium por día', () => {
  const nuevo = copia();
  nuevo.picks.push({ ...nuevo.picks[0], id: 'extra-1' });
  nuevo.picks.push({ ...nuevo.picks[2], id: 'extra-2' });
  const { errores } = revisar(nuevo, null, AHORA);
  assert.ok(errores.some((e) => e.includes('gratis de fútbol')));
  assert.ok(errores.some((e) => e.includes('Premium')));
});

test('mercado es opcional y "esperado" se revisa', () => {
  const nuevo = copia();
  delete nuevo.picks[0].probabilidadMercado;
  nuevo.picks[0].esperado = { valor: '10.5', texto: 'Córners esperados' };
  assert.deepEqual(revisar(nuevo, null, AHORA).errores, []);
  nuevo.picks[0].esperado = { valor: 10.5 };
  assert.ok(revisar(nuevo, null, AHORA).errores.some((e) => e.includes('esperado')));
});

// Un día con las reglas nuevas (desde el 10/12): 2 gratis y 2+2 Premium.
const diaNuevo = () => {
  const base = {
    inicio: '2026-12-11T12:00', competicion: 'Prueba', partido: 'A vs B', probabilidad: 60,
    cuotaVista: 1.6, cuotaMinima: 1.5, porQue: ['Dato 1.', 'Dato 2.', 'Dato 3.'], aTenerEnCuenta: [], estado: 'pendiente',
  };
  const p = (id, deporte, tipo) => ({ ...base, id, deporte, tipo, pick: `Pick ${id}` });
  return {
    version: 1, actualizado: '2026-12-10T23:00:00-05:00', premiumDesbloqueado: true,
    picks: [
      p('g-f', 'futbol', 'gratis'), p('g-b', 'basquet', 'gratis'),
      p('p-f1', 'futbol', 'premium'), p('p-f2', 'futbol', 'premium'),
      p('p-b1', 'basquet', 'premium'), p('p-b2', 'basquet', 'premium'),
    ],
  };
};
const AHORA_10 = '2026-12-10T20:00';

test('desde el 10/12: hasta 4 Premium por día, con cualquier mezcla de deportes', () => {
  const mezclas = [
    ['futbol', 'futbol', 'basquet', 'basquet'], ['futbol', 'futbol', 'futbol', 'hockey'],
    ['futbol', 'basquet', 'hockey', 'hockey'], ['hockey', 'hockey', 'hockey', 'hockey'], ['hockey'],
  ];
  for (const mezcla of mezclas) {
    const d = diaNuevo();
    const base = d.picks[2];
    d.picks = [...d.picks.slice(0, 2), ...mezcla.map((deporte, i) => ({ ...base, id: `m-${i}`, deporte }))];
    assert.deepEqual(revisar(d, null, AHORA_10).errores, [], mezcla.join('+'));
  }
  // Un quinto Premium no pasa, sea del deporte que sea.
  for (const deporte of ['futbol', 'basquet', 'hockey']) {
    const mas = diaNuevo();
    mas.picks.push({ ...mas.picks[4], id: 'p-5', deporte });
    assert.ok(revisar(mas, null, AHORA_10).errores.some((e) => e.includes('5 picks Premium (máximo 4 por día)')), deporte);
  }
});

test('desde el 10/12: cuota mínima 1.50 en todos los picks', () => {
  const d = diaNuevo();
  d.picks[0].cuotaMinima = 1.57;
  assert.ok(revisar(d, null, AHORA_10).errores.some((e) => e.includes('debe ser 1.50')));
  // Los picks anteriores al 10/12 conservan su cuota mínima.
  assert.deepEqual(revisar(copia(), null, AHORA).errores, []);
});

test('desde el 10/12: avisa si "Por qué" no tiene 3 datos', () => {
  const d = diaNuevo();
  d.picks[0].porQue = ['Un solo dato.'];
  const r = revisar(d, null, AHORA_10);
  assert.deepEqual(r.errores, []);
  assert.ok(r.avisos.some((a) => a.includes('3 datos')));
});

test('sin excusas: no nombra fuentes ni dice que faltan datos', () => {
  for (const frase of ['Celta suma 3.5 córners, según la fuente.', 'Faltan datos del rival.', 'No hay datos recientes.']) {
    const d = diaNuevo();
    d.picks[0].porQue[0] = frase;
    assert.ok(revisar(d, null, AHORA_10).errores.some((e) => e.includes('fuentes')), frase);
  }
});

test('detecta campos faltantes o mal escritos', () => {
  const nuevo = copia();
  delete nuevo.picks[0].pick;
  nuevo.picks[1].probabilidad = '63%';
  nuevo.picks[2].estado = 'ganado';
  nuevo.picks[3].inicio = '9 dic 15:00';
  const { errores } = revisar(nuevo, null, AHORA);
  assert.equal(errores.length, 4);
});

test('un pick nuevo no se publica si su partido ya empezó', () => {
  const antes = diaNuevo();
  antes.picks = antes.picks.slice(0, 2);
  // A las 12:30 del 11/12 los partidos de las 12:00 ya empezaron.
  const errores = revisar(diaNuevo(), antes, '2026-12-11T12:30').errores;
  assert.ok(errores.some((e) => e.includes('p-f1') && e.includes('ya empezó')));
  assert.ok(!errores.some((e) => e.includes('"g-f"')));
  // Antes del partido sí se puede agregar.
  assert.deepEqual(revisar(diaNuevo(), antes, '2026-12-11T09:00').errores, []);
});

test('historialDesde y basquetEnLaManana deben ser fechas', () => {
  const d = diaNuevo();
  d.historialDesde = '2026-12-10';
  d.basquetEnLaManana = ['2026-12-11'];
  assert.deepEqual(revisar(d, null, AHORA_10).errores, []);
  d.historialDesde = '10 dic';
  d.basquetEnLaManana = '2026-12-11';
  const errores = revisar(d, null, AHORA_10).errores;
  assert.ok(errores.some((e) => e.includes('historialDesde')));
  assert.ok(errores.some((e) => e.includes('basquetEnLaManana')));
});

test('solo se puede retirar un día de prueba autorizado', () => {
  const antes = diaNuevo();
  const sinNada = { ...antes, picks: [] };
  assert.equal(revisar(sinNada, antes, AHORA_10).errores.filter((e) => e.includes('desapareció')).length, 6);
  const retirado = { ...antes, picks: antes.picks.map((p) => ({ ...p, inicio: '2026-12-12T12:00' })) };
  assert.deepEqual(revisar(sinNada, retirado, AHORA_10).errores, []);
});
