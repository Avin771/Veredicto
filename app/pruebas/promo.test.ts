import assert from 'node:assert/strict';
import { test } from 'node:test';
import { leerPromo, proximaRevision, textoFranja, tocaMensaje } from '../src/logica/promo.ts';

const fecha = (t: string) => ({ toMillis: () => Date.parse(t) });
const INICIO = Date.parse('2026-12-26T05:00:00Z');
const FIN = Date.parse('2026-12-27T05:00:00Z');
const doc = { activo: true, inicio: fecha('2026-12-26T05:00:00Z'), fin: fecha('2026-12-27T05:00:00Z'), titulo: 'Regalo de Navidad', mensaje: 'Hola' };

test('promo: la franja dice hasta las 23:59 de Ecuador', () => {
  assert.equal(textoFranja(leerPromo(doc)!), 'Regalo de Navidad: Premium gratis hasta las 23:59 (hora Ecuador)');
});

test('promo: un documento incompleto o al revés no abre nada', () => {
  assert.equal(leerPromo(undefined), null);
  assert.equal(leerPromo({ activo: true }), null);
  assert.equal(leerPromo({ ...doc, inicio: doc.fin, fin: doc.inicio }), null);
  assert.equal(leerPromo({ ...doc, activo: 'si' })!.activo, false);
});

test('promo: se vuelve a preguntar justo al abrir y al cerrar', () => {
  const p = leerPromo(doc);
  assert.equal(proximaRevision(p, false, INICIO - 3600_000), 300_000);
  assert.equal(proximaRevision(p, false, INICIO - 10_000), 11_500);
  assert.equal(proximaRevision(p, true, INICIO + 3600_000), 60_000);
  assert.equal(proximaRevision(p, true, FIN - 5_000), 6_500);
  assert.equal(proximaRevision(p, true, FIN + 1_000), 10_000);
  assert.equal(proximaRevision(p, false, FIN + 5 * 60_000), 60_000);
  assert.equal(proximaRevision(null, false, INICIO), 300_000);
});

test('promo: el mensaje sale solo el día siguiente', () => {
  assert.equal(tocaMensaje(FIN, FIN - 1), false);
  assert.equal(tocaMensaje(FIN, FIN + 3600_000), true);
  assert.equal(tocaMensaje(FIN, FIN + 25 * 3600_000), false);
});
