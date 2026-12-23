import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PERMANENTE, correoLimpio, estadoPremium, hastaPara } from '../src/logica/premium.ts';

// 20 dic 2026, 21:00 en Ecuador
const AHORA = Date.parse('2026-12-20T21:00:00-05:00');
const fin = (dia: string) => Date.parse(`${dia}T23:59:59-05:00`);

test('activar cuenta desde hoy y vence al final del día', () => {
  assert.equal(hastaPara(30, AHORA), fin('2027-01-19'));
  assert.equal(hastaPara(365, AHORA), fin('2027-12-20'));
  assert.equal(hastaPara('permanente', AHORA), PERMANENTE);
});

test('renovar suma desde el vencimiento si sigue vigente, y desde hoy si ya venció', () => {
  assert.equal(hastaPara(30, AHORA, fin('2027-01-10')), fin('2027-02-09'));
  assert.equal(hastaPara(30, AHORA, fin('2026-12-01')), fin('2027-01-19'));
});

test('a las 23:30 de Ecuador todavía cuenta como el mismo día', () => {
  assert.equal(hastaPara(30, Date.parse('2026-12-20T23:30:00-05:00')), fin('2027-01-19'));
});

test('correos', () => {
  assert.equal(correoLimpio('  Papa.Ortega@Hotmail.com '), 'papa.ortega@hotmail.com');
  assert.equal(correoLimpio('sin-arroba.com'), null);
  assert.equal(correoLimpio('a@b'), null);
  // Pegado desde WhatsApp u otra app: espacios en medio, caracteres invisibles, mailto y signos.
  for (const x of ['gingoz76 @gmail.com', 'Gingoz76@gmail.com\n', '\u200bgingoz76@gmail.com', '\u202agingoz76@gmail.com\u202c', 'gingoz76\u00a0@gmail.com', 'mailto:gingoz76@gmail.com', '<gingoz76@gmail.com>', 'gingoz76@gmail.com.']) {
    assert.equal(correoLimpio(x), 'gingoz76@gmail.com', JSON.stringify(x));
  }
  assert.equal(correoLimpio('gingoz76@gmail,com'), null);
  assert.equal(correoLimpio('uno@gmail.com dos@gmail.com'), null);
});

test('estado en la lista', () => {
  assert.equal(estadoPremium(PERMANENTE, AHORA), 'permanente');
  assert.equal(estadoPremium(AHORA - 1, AHORA), 'vencido');
  assert.equal(estadoPremium(AHORA + 2 * 864e5, AHORA), 'pronto');
  assert.equal(estadoPremium(AHORA + 10 * 864e5, AHORA), 'vigente');
});
