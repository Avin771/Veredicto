import { test } from 'node:test';
import assert from 'node:assert/strict';
import { acumulado, casillasDelMes, porDia, porMercado, tonoDelDia } from '../src/logica/rendimiento.ts';
import type { Pick } from '../src/logica/picks.ts';

const p = (inicio: string, estado: Pick['estado'], o: Partial<Pick> = {}): Pick => ({
  id: inicio + estado + Math.random(), inicio, deporte: 'futbol', competicion: 'Liga', partido: 'A vs B', pick: 'Más de 2.5 goles',
  tipo: 'gratis', probabilidad: 60, cuotaVista: 1.6, cuotaMinima: 1.5, porQue: ['a'], aTenerEnCuenta: [], estado, ...o,
});

const lista = [
  p('2026-12-10T10:00', 'acertado'), p('2026-12-10T12:00', 'fallado'),
  p('2026-12-11T10:00', 'acertado'), p('2026-12-11T12:00', 'acertado', { deporte: 'hockey', pick: 'Menos de 6.5 goles' }),
  p('2026-12-12T10:00', 'pendiente', { pick: 'A gana' }), p('2026-12-12T11:00', 'anulado'),
];

test('por día y acumulado', () => {
  const d = porDia(lista);
  assert.deepEqual(d.map((x) => [x.dia, x.acertados, x.fallados, x.pendientes]), [['2026-12-10', 1, 1, 0], ['2026-12-11', 2, 0, 0], ['2026-12-12', 0, 0, 1]]);
  assert.deepEqual(acumulado(d), [{ dia: '2026-12-10', total: 1 }, { dia: '2026-12-11', total: 3 }]);
});

test('tono del día', () => {
  assert.equal(tonoDelDia(undefined), 'vacio');
  assert.equal(tonoDelDia({ dia: 'x', acertados: 4, fallados: 1, pendientes: 0 }), 'alto');
  assert.equal(tonoDelDia({ dia: 'x', acertados: 3, fallados: 3, pendientes: 0 }), 'medio');
  assert.equal(tonoDelDia({ dia: 'x', acertados: 1, fallados: 3, pendientes: 0 }), 'bajo');
  assert.equal(tonoDelDia({ dia: 'x', acertados: 1, fallados: 0, pendientes: 2 }), 'enJuego');
});

test('casillas del mes empiezan en lunes', () => {
  const c = casillasDelMes('2026-12'); // el 1 de diciembre de 2026 es martes
  assert.equal(c[0], null);
  assert.equal(c[1], '2026-12-01');
  assert.equal(c.length, 1 + 31);
});

test('por mercado', () => {
  assert.deepEqual(porMercado(lista), [
    { nombre: 'Goles (más/menos)', acertados: 2, cerrados: 3 },
    { nombre: 'Totales de hockey', acertados: 1, cerrados: 1 },
  ]);
});
