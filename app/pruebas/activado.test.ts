import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fechaCorta, textoDelPlan, textoDesbloqueados, vencioDeVerdad } from '../src/logica/activado.ts';

const AHORA = Date.parse('2026-12-21T20:00:00Z');
const ENE21 = Date.parse('2027-01-21T23:59:59-05:00');
const DIC31 = Date.parse('2026-12-31T23:59:59-05:00');

test('fecha corta en hora de Ecuador, con año solo si cambia', () => {
  assert.equal(fechaCorta(DIC31, AHORA), '31 dic');
  assert.equal(fechaCorta(ENE21, AHORA), '21 ene 2027');
  // 00:30 UTC del 1 de enero todavía es 31 de diciembre en Ecuador
  assert.equal(fechaCorta(Date.parse('2027-01-01T00:30:00Z'), AHORA), '31 dic');
});

test('texto del plan según el tipo', () => {
  assert.equal(textoDelPlan({ hasta: DIC31, tipo: 'play', plan: 'mensual' }, AHORA), 'Plan mensual · se renueva el 31 dic · cancélalo cuando quieras en Google Play');
  assert.equal(textoDelPlan({ hasta: DIC31, tipo: 'play' }, AHORA), 'Suscripción · se renueva el 31 dic · cancélalo cuando quieras en Google Play');
  assert.equal(textoDelPlan({ hasta: ENE21, tipo: 'fundador' }, AHORA), 'Plan Fundador · activo hasta el 21 ene 2027');
  assert.equal(textoDelPlan({ hasta: DIC31, tipo: 'privado' }, AHORA), 'Premium activo hasta el 31 dic');
  assert.equal(textoDelPlan({ hasta: Date.parse('2100-01-01T05:00:00Z'), tipo: 'privado' }, AHORA), 'Premium sin fecha de vencimiento');
  assert.equal(textoDelPlan({ hasta: null }, AHORA), 'Premium sin fecha de vencimiento');
});

test('cuántos picks se desbloquearon', () => {
  assert.equal(textoDesbloqueados(4), 'Se desbloquearon los 4 picks premium de hoy.');
  assert.equal(textoDesbloqueados(1), 'Se desbloqueó el pick premium de hoy.');
  assert.equal(textoDesbloqueados(0), 'Los picks premium se publican cada día a las 00:00.');
});

test('solo vence de verdad si hay fecha pasada', () => {
  assert.equal(vencioDeVerdad({ activo: false, hasta: AHORA - 1000 }, AHORA), true);
  assert.equal(vencioDeVerdad({ activo: false, hasta: null }, AHORA), false); // error de lectura o sin sesión
  assert.equal(vencioDeVerdad({ activo: true, hasta: DIC31 }, AHORA), false);
});
