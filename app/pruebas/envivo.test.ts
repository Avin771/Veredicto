import { test } from 'node:test';
import assert from 'node:assert/strict';
import { comoVa, faltaParaMedianoche, leerEvento, relojEnEspanol, rutaEspn, tocaSeguir } from '../src/logica/envivo.ts';
import type { Pick } from '../src/logica/picks.ts';

const base = (o: Partial<Pick>): Pick => ({
  id: 'x', inicio: '2026-12-20T19:00', deporte: 'hockey', competicion: 'NHL', partido: 'Edmonton Oilers vs Anaheim Ducks', pick: 'Menos de 6.5 goles',
  tipo: 'gratis', probabilidad: 57, cuotaVista: 1.7, cuotaMinima: 1.5, porQue: ['a'], aTenerEnCuenta: [], estado: 'pendiente', ...o,
});
const ev = (casa: [string, string, string], fuera: [string, string, string], state = 'in', detalle = "2nd 12:30") => ({
  date: '2026-12-21T00:00Z',
  status: { type: { state, shortDetail: detalle } },
  competitions: [{ competitors: [
    { homeAway: 'home', score: casa[2], team: { displayName: casa[0], abbreviation: casa[1] } },
    { homeAway: 'away', score: fuera[2], team: { displayName: fuera[0], abbreviation: fuera[1] } },
  ] }],
});

test('liga de ESPN', () => {
  assert.equal(rutaEspn(base({})), 'hockey/nhl');
  assert.equal(rutaEspn(base({ competicion: 'Premier League' })), 'soccer/eng.1');
  assert.equal(rutaEspn(base({ ligaEspn: 'ksa.1' })), 'soccer/ksa.1');
  assert.equal(rutaEspn(base({ competicion: 'Azerbaiyán' })), null);
});

test('encuentra el partido, aunque ESPN tenga local y visita al revés', () => {
  const eventos = [ev(['Boston Bruins', 'BOS', '1'], ['Philadelphia Flyers', 'PHI', '0']), ev(['Anaheim Ducks', 'ANA', '2'], ['Edmonton Oilers', 'EDM', '3'])];
  const e = leerEvento(base({}), eventos)!;
  assert.deepEqual({ fase: e.fase, marcador: e.marcador, reloj: e.reloj, prorroga: e.prorroga, suspendido: e.suspendido }, { fase: 'jugando', marcador: { local: 3, visita: 2 }, reloj: '2.º periodo 12:30', prorroga: false, suspendido: false });
  assert.equal(leerEvento(base({ partido: 'Toronto vs Washington' }), eventos), null);
});

test('reloj en español', () => {
  assert.equal(relojEnEspanol("67'", 'jugando', false), "67'");
  assert.equal(relojEnEspanol('HT', 'jugando', false), 'Descanso');
  assert.equal(relojEnEspanol('End of 2nd', 'jugando', true), 'Descanso');
  assert.equal(relojEnEspanol('Final/OT', 'final', true), 'Final (con prórroga)');
  assert.equal(relojEnEspanol('11:33 - 4th', 'jugando', false), '4.º cuarto 11:33');
  assert.equal(relojEnEspanol('FT', 'final', false), 'Final');
});

test('cómo va el pick', () => {
  const mas = base({ pick: 'Más de 2.5 goles', deporte: 'futbol' });
  assert.deepEqual(comoVa(mas, { local: 2, visita: 1 }, 'jugando'), { texto: 'Ya se cumple ✓', bien: true, barra: 1 });
  assert.deepEqual(comoVa(mas, { local: 1, visita: 0 }, 'jugando'), { texto: 'Faltan 2 goles', bien: false, barra: 1 / 3 });
  assert.deepEqual(comoVa(mas, { local: 2, visita: 0 }, 'jugando')?.texto, 'Falta 1 gol');
  assert.equal(comoVa(base({}), { local: 3, visita: 2 }, 'jugando')?.texto, 'Por ahora va bien');
  assert.equal(comoVa(base({}), { local: 4, visita: 3 }, 'jugando')?.texto, 'Ya pasó la línea ✗');
  assert.equal(comoVa(base({ pick: 'Edmonton gana' }), { local: 1, visita: 1 }, 'jugando')?.texto, 'Por ahora empatan');
  assert.equal(comoVa(base({}), { local: 0, visita: 0 }, 'antes'), null);
});

test('cuándo se sigue el marcador', () => {
  const i = Date.parse('2026-12-21T00:00Z'); // 19:00 en Ecuador
  assert.equal(tocaSeguir(base({}), i - 60 * 60_000), false);
  assert.equal(tocaSeguir(base({}), i + 60 * 60_000), true);
  assert.equal(tocaSeguir(base({ estado: 'acertado' }), i + 60 * 60_000), false);
});

test('cuenta regresiva a las 00:00 de Ecuador', () => {
  assert.deepEqual(faltaParaMedianoche(Date.parse('2026-12-21T03:36:50Z')), [1, 23, 10]); // 22:36:50 en Ecuador
  assert.deepEqual(faltaParaMedianoche(Date.parse('2026-12-21T05:00:00Z')), [0, 0, 0]);
});

test('reloj de la NHL como lo manda ESPN en vivo', () => {
  assert.equal(relojEnEspanol('19:15 - 1st', 'jugando', true), '1.º periodo 19:15');
  assert.equal(relojEnEspanol('4:32 - OT', 'jugando', true), 'Prórroga 4:32');
  assert.equal(relojEnEspanol('5:10 - 3rd', 'jugando', false), '3.º cuarto 5:10');
});
