import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tarjetaDelDia, textoDeTarjeta } from '../src/logica/compartir.ts';
import type { Pick } from '../src/logica/picks.ts';

const p = (id: string, inicio: string, estado: Pick['estado'], tipo: Pick['tipo'] = 'gratis', o: Partial<Pick> = {}): Pick => ({
  id, inicio, deporte: 'futbol', competicion: 'Liga', partido: `Local ${id} vs Visita`, pick: 'Más de 2.5 goles',
  tipo, probabilidad: 60, cuotaVista: 1.6, cuotaMinima: 1.5, porQue: ['a'], aTenerEnCuenta: [], estado, ...o,
});
const picks = [
  p('b', '2026-12-20T19:00', 'acertado'),
  p('a', '2026-12-20T10:00', 'fallado'),
  p('c', '2026-12-20T12:00', 'acertado', 'premium'),
  p('d', '2026-12-20T13:00', 'pendiente'),
  p('e', '2026-12-20T14:00', 'fallado', 'premium', { ocultoEnHistorial: true }),
  p('f', '2026-12-19T14:00', 'acertado'),
];

test('sin Premium solo van los gratis terminados, por hora', () => {
  const t = tarjetaDelDia(picks, '2026-12-20', false, false)!;
  assert.equal(t.titular, '1 de 2');
  assert.deepEqual(t.lineas.map((l) => l.texto.slice(6, 7)), ['a', 'b']);
});

test('con Premium entran todos menos los retirados', () => {
  const t = tarjetaDelDia(picks, '2026-12-20', true, false)!;
  assert.equal(t.titular, '2 de 3');
});

test('día con picks retirados: solo los aciertos', () => {
  assert.equal(tarjetaDelDia(picks, '2026-12-20', true, true)!.titular, '2 aciertos');
});

test('sin picks terminados no hay tarjeta', () => {
  assert.equal(tarjetaDelDia(picks, '2026-12-21', true, false), null);
});

test('texto para compartir', () => {
  const t = tarjetaDelDia(picks, '2026-12-19', true, false)!;
  assert.match(textoDeTarjeta(t), /^Veredicto · .*19 dic\n1 de 1\n\n✅ Local f vs Visita · Más de 2.5 goles\n\nCada pick, un juicio · Solo \+18\nhttps:\/\/veredicto.web.app$/);
});
