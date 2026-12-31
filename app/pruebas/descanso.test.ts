import assert from 'node:assert/strict';
import { test } from 'node:test';
import { descansoDe } from '../src/logica/descanso.ts';

test('descanso: solo el 1 de enero de 2027', () => {
  assert.equal(descansoDe('2026-12-31'), null);
  assert.match(descansoDe('2027-01-01')?.texto ?? '', /Feliz Año Nuevo/);
  assert.equal(descansoDe('2027-01-02'), null);
});
