import assert from 'node:assert/strict';
import { test } from 'node:test';
import { leerSuscripcion, nuevoPremium, planDe } from '../logica.js';

const AHORA = Date.parse('2026-12-21T20:00:00Z');
const base = (cambios = {}) => ({
  subscriptionState: 'SUBSCRIPTION_STATE_ACTIVE',
  acknowledgementState: 'ACKNOWLEDGEMENT_STATE_PENDING',
  externalAccountIdentifiers: { obfuscatedExternalAccountId: 'uid123' },
  testPurchase: {},
  lineItems: [{ productId: 'veredicto_premium', expiryTime: '2027-01-21T20:00:00Z', offerDetails: { basePlanId: 'mensual' } }],
  ...cambios,
});

test('planes base', () => {
  assert.equal(planDe('anual'), 'anual');
  assert.equal(planDe('otro'), null);
});

test('compra activa', () => {
  const s = leerSuscripcion(base(), AHORA);
  assert.deepEqual(s, { hasta: Date.parse('2027-01-21T20:00:00Z'), plan: 'mensual', estado: 'SUBSCRIPTION_STATE_ACTIVE', vigente: true, cuenta: 'uid123', porReconocer: true, prueba: true });
});

test('cancelada pero pagada hasta el final: sigue vigente', () => {
  assert.equal(leerSuscripcion(base({ subscriptionState: 'SUBSCRIPTION_STATE_CANCELED' }), AHORA).vigente, true);
});

test('vencida, en espera, pausada o pendiente: sin acceso', () => {
  for (const e of ['SUBSCRIPTION_STATE_EXPIRED', 'SUBSCRIPTION_STATE_ON_HOLD', 'SUBSCRIPTION_STATE_PAUSED', 'SUBSCRIPTION_STATE_PENDING']) {
    assert.equal(leerSuscripcion(base({ subscriptionState: e }), AHORA).vigente, false, e);
  }
  const pasada = base({ lineItems: [{ productId: 'veredicto_premium', expiryTime: '2026-12-01T00:00:00Z', offerDetails: { basePlanId: 'anual' } }] });
  assert.equal(leerSuscripcion(pasada, AHORA).vigente, false);
});

test('otro producto: no es de Veredicto', () => {
  assert.equal(leerSuscripcion(base({ lineItems: [{ productId: 'otra_cosa', expiryTime: '2027-01-21T20:00:00Z' }] }), AHORA), null);
});

test('Premium de la lista más largo no se pisa', () => {
  const s = leerSuscripcion(base(), AHORA);
  assert.equal(nuevoPremium({ tipo: 'permanente', hasta: Date.parse('2100-01-01') }, s), null);
  assert.equal(nuevoPremium({ tipo: 'fundador', hasta: Date.parse('2027-01-31') }, s), null);
  assert.deepEqual(nuevoPremium({ tipo: 'privado', hasta: Date.parse('2026-12-25') }, s), { hasta: s.hasta, tipo: 'play', plan: 'mensual' });
  assert.deepEqual(nuevoPremium(null, s), { hasta: s.hasta, tipo: 'play', plan: 'mensual' });
  // Una suscripción de Play que vence o se reembolsa sí se actualiza (aunque baje la fecha).
  assert.deepEqual(nuevoPremium({ tipo: 'play', hasta: Date.parse('2027-06-01') }, s), { hasta: s.hasta, tipo: 'play', plan: 'mensual' });
});
