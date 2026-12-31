import assert from 'node:assert/strict';
import { test } from 'node:test';
import { descansoDe, diaEnPantalla } from '../src/logica/descanso.ts';

test('descanso: solo el 1 de enero de 2027', () => {
  assert.equal(descansoDe('2026-12-31'), null);
  assert.match(descansoDe('2027-01-01')?.texto ?? '', /Feliz Año Nuevo/);
  assert.equal(descansoDe('2027-01-02'), null);
});

test('el 31 se sigue viendo hasta las 2:00 del 1 de enero; los demás días cambian a las 00:00', () => {
  const en = (t: string) => diaEnPantalla(new Date(`${t}-05:00`));
  assert.equal(en('2026-12-31T23:59:59'), '2026-12-31');
  assert.equal(en('2027-01-01T00:00:00'), '2026-12-31');
  assert.equal(en('2027-01-01T01:59:59'), '2026-12-31');
  assert.equal(en('2027-01-01T02:00:00'), '2027-01-01');
  assert.equal(en('2027-01-02T00:00:00'), '2027-01-02');
  assert.equal(en('2026-12-31T00:00:00'), '2026-12-31');
});
