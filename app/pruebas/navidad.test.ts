import assert from 'node:assert/strict';
import { test } from 'node:test';
import { esNavidad } from '../src/logica/navidad.ts';

test('navidad: del 24 a las 00:00 al 26 a las 23:59, hora de Ecuador', () => {
  assert.equal(esNavidad(Date.parse('2026-12-23T23:59:59-05:00')), false);
  assert.equal(esNavidad(Date.parse('2026-12-24T00:00:00-05:00')), true);
  assert.equal(esNavidad(Date.parse('2026-12-26T23:59:59-05:00')), true);
  assert.equal(esNavidad(Date.parse('2026-12-27T00:00:00-05:00')), false);
});
