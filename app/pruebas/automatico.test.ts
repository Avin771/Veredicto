import assert from 'node:assert/strict';
import { test } from 'node:test';
import { decidir, equipoDe, type Partido } from '../src/logica/automatico.ts';
import type { Pick } from '../src/logica/picks.ts';

const pick = (cambios: Partial<Pick>): Pick => ({
  id: 'x', inicio: '2026-12-21T12:00', deporte: 'futbol', competicion: 'Premier League', partido: 'Chelsea vs Aston Villa',
  pick: 'Más de 2.5 goles', tipo: 'gratis', probabilidad: 60, esperado: 2.5, cuotaVista: 1.6, cuotaMinima: 1.5,
  porQue: [], aTenerEnCuenta: [], estado: 'pendiente', ...cambios,
} as Pick);
const jugando = (l: number, v: number, extra: Partial<Partido> = {}): Partido => ({ fase: 'jugando', marcador: { local: l, visita: v }, ...extra });
const final = (l: number, v: number, extra: Partial<Partido> = {}): Partido => ({ fase: 'final', marcador: { local: l, visita: v }, ...extra });
const estado = (p: Pick, m: Partido) => {
  const d = decidir(p, m);
  return d ? `${d.estado}${d.adelantado ? ' (adelantado)' : ''}` : null;
};

test('más de 2.5 goles: acierta con el 3.er gol, sin esperar al final', () => {
  const p = pick({});
  assert.equal(estado(p, jugando(1, 1)), null);
  assert.equal(estado(p, jugando(2, 1)), 'acertado (adelantado)');
  assert.equal(estado(p, final(1, 1)), 'fallado');
  assert.equal(estado(p, final(3, 0)), 'acertado');
});

test('menos de 2.5 goles: falla con el 3.er gol; acierta al final', () => {
  const p = pick({ pick: 'Menos de 2.5 goles' });
  assert.equal(estado(p, jugando(1, 1)), null);
  assert.equal(estado(p, jugando(2, 1)), 'fallado (adelantado)');
  assert.equal(estado(p, final(1, 0)), 'acertado');
});

test('NHL: la prórroga y el shootout cuentan; en fútbol no', () => {
  const hockey = pick({ deporte: 'hockey', competicion: 'NHL', partido: 'Florida Panthers vs St. Louis Blues', pick: 'Más de 5.5 goles' });
  assert.equal(estado(hockey, final(4, 3, { prorroga: true, reglamentario: { local: 3, visita: 3 } })), 'acertado');
  const futbol = pick({ pick: 'Más de 2.5 goles' });
  assert.equal(estado(futbol, final(2, 1, { prorroga: true, reglamentario: { local: 1, visita: 1 } })), 'fallado');
  // Fue a prórroga y no se sabe el marcador del tiempo normal: que lo marque Iván.
  assert.equal(estado(futbol, final(2, 1, { prorroga: true })), null);
});

test('quién gana: solo al final; el empate en fútbol es fallo', () => {
  const p = pick({ pick: 'Gana Southampton', partido: 'Southampton vs Leeds' });
  assert.equal(estado(p, jugando(2, 0)), null);
  assert.equal(estado(p, final(2, 0)), 'acertado');
  assert.equal(estado(p, final(1, 1)), 'fallado');
  const j = pick({ pick: 'Juventus gana', partido: 'Lazio vs Juventus' });
  assert.equal(estado(j, final(0, 2)), 'acertado');
  const h = pick({ deporte: 'hockey', pick: 'Colorado gana', partido: 'Colorado Avalanche vs Dallas Stars' });
  assert.equal(estado(h, final(3, 2, { prorroga: true, reglamentario: { local: 2, visita: 2 } })), 'acertado');
});

test('ambos equipos marcan', () => {
  const si = pick({ pick: 'Ambos equipos marcan: Sí' });
  assert.equal(estado(si, jugando(1, 0)), null);
  assert.equal(estado(si, jugando(1, 1)), 'acertado (adelantado)');
  assert.equal(estado(si, final(2, 0)), 'fallado');
  const no = pick({ pick: 'Ambos equipos marcan: No' });
  assert.equal(estado(no, jugando(1, 1)), 'fallado (adelantado)');
  assert.equal(estado(no, final(0, 0)), 'acertado');
});

test('goles, córners y remates de un equipo', () => {
  const g = pick({ pick: 'Sevilla: más de 1.5 goles', partido: 'Getafe vs Sevilla' });
  assert.equal(equipoDe(g, 'Sevilla'), 'visita');
  assert.equal(estado(g, jugando(0, 2)), 'acertado (adelantado)');
  assert.equal(estado(g, final(3, 1)), 'fallado');
  const c = pick({ pick: 'Atlético: menos de 4.5 córners propios', partido: 'Atlético de Madrid vs Betis' });
  assert.equal(estado(c, final(1, 0)), null); // sin estadísticas: lo marca Iván
  assert.equal(estado(c, final(1, 0, { corners: { local: 3, visita: 6 } })), 'acertado');
  assert.equal(estado(c, jugando(1, 0, { corners: { local: 5, visita: 2 } })), 'fallado (adelantado)');
  const r = pick({ pick: 'Real Madrid: más de 12.5 remates', partido: 'Real Madrid vs Alavés' });
  assert.equal(estado(r, final(2, 0, { remates: { local: 15, visita: 4 } })), 'acertado');
});

test('hándicap: al final; el empate exacto lo ve Iván', () => {
  const p = pick({ pick: 'Inter: hándicap -1', partido: 'Inter vs Cagliari' });
  assert.equal(estado(p, jugando(3, 0)), null);
  assert.equal(estado(p, final(3, 1)), 'acertado');
  assert.equal(estado(p, final(2, 1)), null);
  assert.equal(estado(p, final(1, 1)), 'fallado');
});

test('córners del partido', () => {
  const p = pick({ pick: 'Más de 9.5 córners' });
  assert.equal(estado(p, jugando(0, 0, { corners: { local: 6, visita: 4 } })), 'acertado (adelantado)');
  assert.equal(estado(p, final(0, 0, { corners: { local: 4, visita: 4 } })), 'fallado');
});

test('lo que no se marca solo: tarjetas, jugadores, suspendidos y ya marcados', () => {
  assert.equal(estado(pick({ pick: 'Más de 4.5 tarjetas' }), final(1, 1)), null);
  assert.equal(estado(pick({ deporte: 'basquet', pick: 'Jayson Tatum: más de 27.5 puntos' }), final(110, 100)), null);
  assert.equal(estado(pick({}), final(3, 0, { suspendido: true })), null);
  assert.equal(estado(pick({ estado: 'acertado' }), final(3, 0)), null);
  assert.equal(estado(pick({}), { fase: 'antes', marcador: { local: 0, visita: 0 } }), null);
});

test('variantes de texto de picks reales', () => {
  const tot = pick({ deporte: 'hockey', pick: 'Más de 5.5 goles totales', partido: 'Vancouver Canucks vs San José Sharks' });
  assert.equal(estado(tot, final(4, 2)), 'acertado');
  const fil = pick({ deporte: 'hockey', pick: 'Filadelfia gana (con prórroga)', partido: 'Philadelphia Flyers vs New York Rangers' });
  assert.equal(estado(fil, final(3, 2, { prorroga: true, reglamentario: { local: 2, visita: 2 } })), 'acertado');
  assert.equal(estado(fil, final(1, 4)), 'fallado');
  const inc = pick({ deporte: 'hockey', pick: 'Florida gana (incluye prórroga)', partido: 'Florida Panthers vs St. Louis Blues' });
  assert.equal(estado(inc, final(3, 2, { prorroga: true, reglamentario: { local: 2, visita: 2 } })), 'acertado');
  const hil = pick({ pick: 'Al Hilal marca más de 2.5 goles', partido: 'Al Riyadh vs Al Hilal' });
  assert.equal(estado(hil, jugando(0, 3)), 'acertado (adelantado)');
  assert.equal(estado(hil, final(0, 2)), 'fallado');
});

test('picks del 22/12: ambos marcan sin "Sí" y gana por 3 o más', () => {
  const ambos = pick({ pick: 'Ambos equipos marcan', partido: 'Inter vs Lazio', regla: { tipo: 'ambos_marcan', valor: true } as Pick['regla'] });
  assert.equal(estado(ambos, jugando(1, 0)), null);
  assert.equal(estado(ambos, jugando(1, 1)), 'acertado (adelantado)');
  assert.equal(estado(ambos, final(2, 0)), 'fallado');
  const fen = pick({ pick: 'Fenerbahçe gana por 3 goles o más', partido: 'Fenerbahçe vs 24 Erzincanspor', regla: { tipo: 'otro' } });
  assert.equal(estado(fen, jugando(3, 0)), null);
  assert.equal(estado(fen, final(3, 0)), 'acertado');
  assert.equal(estado(fen, final(4, 2)), 'fallado');
});

test('tarjetas: solo se marca si todas las formas de contarlas dan lo mismo', () => {
  const p = pick({ pick: 'Más de 3.5 tarjetas', regla: { tipo: 'otro' } });
  const t = (a: number, b: number, c = a, d = b) => ({ tarjetas: { min: { local: a, visita: b }, max: { local: c, visita: d } } });
  assert.equal(estado(p, final(1, 0, t(2, 2))), 'acertado');
  assert.equal(estado(p, final(1, 0, t(1, 1))), 'fallado');
  assert.equal(estado(p, final(1, 0, t(2, 1, 2, 2))), null); // la roja cambia el resultado: lo ve Iván
  assert.equal(estado(p, final(1, 0)), null);
  assert.equal(estado(p, jugando(1, 0, t(2, 2))), 'acertado (adelantado)');
  assert.equal(estado(p, jugando(1, 0, t(1, 1))), null);
  assert.equal(estado(p, final(1, 0, { ...t(3, 3), prorroga: true, reglamentario: { local: 0, visita: 0 } })), null);
  const villa = pick({ pick: 'Aston Villa: menos de 2.5 tarjetas' });
  assert.equal(estado(villa, final(1, 0, t(5, 2))), 'acertado');
  assert.equal(estado(villa, final(1, 0, t(5, 2, 5, 3))), null);
  assert.equal(estado(pick({ pick: 'Más de 3.5 tarjetas amarillas' }), final(1, 0, t(5, 5))), null);
});
