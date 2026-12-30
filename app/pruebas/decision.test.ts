import { test } from 'node:test';
import assert from 'node:assert/strict';
import { comoSeDecidio, cumpleLinea, marcadorDe, reglaDe, siglasDe } from '../src/logica/decision.ts';
import type { Pick } from '../src/logica/picks.ts';

const base = (o: Partial<Pick>): Pick => ({
  id: 'x', inicio: '2026-12-20T10:00', deporte: 'futbol', competicion: 'Liga', partido: 'Rayo Vallecano vs Málaga', pick: 'Rayo gana',
  tipo: 'gratis', probabilidad: 60, cuotaVista: 1.6, cuotaMinima: 1.5, porQue: ['a'], aTenerEnCuenta: [], estado: 'acertado', ...o,
});

test('el marcador sale del guardado o del texto', () => {
  assert.deepEqual(marcadorDe(base({ resultado: 'Terminó 3-2' })), { local: 3, visita: 2 });
  assert.deepEqual(marcadorDe(base({ marcador: { local: 1, visita: 0 }, resultado: 'Terminó 3-2' })), { local: 1, visita: 0 });
  assert.equal(marcadorDe(base({ resultado: undefined })), null);
});

test('picks viejos: la regla se deduce del texto', () => {
  assert.deepEqual(reglaDe(base({ pick: 'Más de 2.5 goles' })), { tipo: 'total_goles', lado: 'mas', linea: 2.5 });
  assert.deepEqual(reglaDe(base({ pick: 'Menos de 6.5 goles' })), { tipo: 'total_goles', lado: 'menos', linea: 6.5 });
  assert.deepEqual(reglaDe(base({ pick: 'Rayo gana' })), { tipo: 'ganador', equipo: 'local' });
  assert.deepEqual(reglaDe(base({ pick: 'Málaga gana', partido: 'Rayo vs Málaga' })), { tipo: 'ganador', equipo: 'visita' });
  assert.equal(reglaDe(base({ pick: 'Más de 9.5 córners' })), null);
});

test('cómo se decidió', () => {
  assert.equal(comoSeDecidio(base({ resultado: 'Terminó 3-2' })), 'Rayo Vallecano ganó 3-2 ✓');
  assert.equal(comoSeDecidio(base({ pick: 'Menos de 2.5 goles', resultado: 'Terminó 1-1' })), '2 goles en total · necesitaba 2 o menos ✓');
  assert.equal(comoSeDecidio(base({ pick: 'Menos de 6.5 goles', estado: 'fallado', resultado: 'Terminó 2-5' })), '7 goles en total · necesitaba 6 o menos ✗');
  assert.equal(comoSeDecidio(base({ pick: 'Más de 5.5 goles', regla: { tipo: 'total_goles', linea: 5.5, lado: 'mas' }, marcador: { local: 1, visita: 0 }, estado: 'fallado' })), '1 gol en total · necesitaba 6 o más ✗');
  assert.equal(comoSeDecidio(base({ regla: { tipo: 'otro' }, resultado: 'Terminó 3-0' })), null);
  assert.equal(comoSeDecidio(base({ estado: 'pendiente', resultado: 'Terminó 3-0' })), null);
});

test('línea de los últimos partidos', () => {
  assert.equal(cumpleLinea({ tipo: 'total_goles', linea: 5.5, lado: 'mas' }, 6), true);
  assert.equal(cumpleLinea({ tipo: 'total_goles', linea: 2.5, lado: 'menos' }, 3), false);
  assert.equal(cumpleLinea({ tipo: 'ganador' }, 3), null);
});

test('iniciales: las del JSON o tres letras del nombre', () => {
  assert.deepEqual(siglasDe(base({ siglas: { local: 'FLA', visita: 'STL' } })), { local: 'FLA', visita: 'STL' });
  assert.deepEqual(siglasDe(base({ partido: 'Schalke 04 vs Mönchengladbach' })), { local: 'SCH', visita: 'MON' });
  assert.deepEqual(siglasDe(base({ partido: 'Al Khaleej vs Al Diriyah' })), { local: 'KHA', visita: 'DIR' });
});

test('cómo se decidió: córners y tarjetas', () => {
  const b = { partido: 'Benfica vs Sporting', local: 'Benfica', visita: 'Sporting CP', regla: { tipo: 'otro' }, resultado: 'Terminó 3-1', marcador: { local: 3, visita: 1 } };
  assert.equal(comoSeDecidio(base({ ...b, pick: 'Benfica: más de 5.5 córners', estado: 'fallado', conteo: 5 })), 'Benfica sacó 5 córners · necesitaba 6 o más ✗');
  assert.equal(comoSeDecidio(base({ ...b, pick: 'Benfica: más de 5.5 córners', estado: 'fallado' })), null);
  assert.equal(comoSeDecidio(base({ ...b, pick: 'Más de 3.5 tarjetas', estado: 'acertado', conteo: 4 })), '4 tarjetas en total · necesitaba 4 o más ✓');
  assert.equal(comoSeDecidio(base({ ...b, pick: 'Benfica: menos de 2.5 tarjetas', estado: 'acertado', conteo: 1 })), 'Benfica vio 1 tarjeta · necesitaba 2 o menos ✓');
});
