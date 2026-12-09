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

test('el archivo real vacío pasa', () => {
  const real = JSON.parse(readFileSync(new URL('../datos/picks.json', import.meta.url), 'utf8'));
  assert.deepEqual(revisar(real, null, AHORA).errores, []);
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

test('detecta campos faltantes o mal escritos', () => {
  const nuevo = copia();
  delete nuevo.picks[0].pick;
  nuevo.picks[1].probabilidad = '63%';
  nuevo.picks[2].estado = 'ganado';
  nuevo.picks[3].inicio = '9 dic 15:00';
  const { errores } = revisar(nuevo, null, AHORA);
  assert.equal(errores.length, 4);
});
