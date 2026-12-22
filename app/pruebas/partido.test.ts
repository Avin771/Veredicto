import assert from 'node:assert/strict';
import { test } from 'node:test';
import { leerPartido, textoBoton, type ResumenEspn } from '../src/logica/partido.ts';
import type { EnVivo } from '../src/logica/envivo.ts';
import type { Pick } from '../src/logica/picks.ts';

const pick = (c: Partial<Pick> = {}) => ({ id: 'x', deporte: 'futbol', partido: 'Inter vs Lazio', pick: 'Más de 2.5 goles', estado: 'pendiente', inicio: '2026-12-22T15:00', ...c }) as Pick;
const p = (...n: string[]) => n.map((displayName) => ({ athlete: { displayName } }));

test('partido de fútbol: goles con marcador, tarjetas, cambios y penales', () => {
  const r: ResumenEspn = {
    keyEvents: [
      { type: { type: 'kickoff' }, clock: { displayValue: '' } },
      { type: { type: 'yellow-card' }, clock: { displayValue: "27'" }, team: { id: '1' }, participants: p('Pavard') },
      { type: { type: 'goal---header' }, scoringPlay: true, clock: { displayValue: "29'" }, team: { id: '2' }, participants: p('Isaksen', 'Rovella'), text: 'Goal! Assisted by Rovella.' },
      { type: { type: 'substitution' }, clock: { displayValue: "45'" }, team: { id: '1' }, participants: p('Diouf', 'Dimarco') },
      { type: { type: 'own-goal' }, scoringPlay: true, clock: { displayValue: "56'" }, team: { id: '1' }, participants: p('Gila') },
      { type: { type: 'penalty---saved' }, clock: { displayValue: "60'" }, team: { id: '2' }, participants: p('Zaccagni') },
      { type: { type: 'penalty---scored' }, scoringPlay: true, shootout: true, team: { id: '2' }, participants: p('Pedro') },
    ],
    boxscore: { teams: [
      { team: { id: '2' }, statistics: [{ name: 'possessionPct', displayValue: '37.9' }, { name: 'wonCorners', displayValue: '1' }] },
      { team: { id: '1' }, statistics: [{ name: 'possessionPct', displayValue: '62.1' }, { name: 'wonCorners', displayValue: '7' }] },
    ] },
    header: { competitions: [{ competitors: [{ id: '1', linescores: [{ displayValue: '0' }, { displayValue: '1' }] }, { id: '2', linescores: [{ displayValue: '1' }, { displayValue: '0' }] }] }] },
  };
  const d = leerPartido(pick(), '1', r);
  assert.deepEqual(d.sucesos.map((s) => [s.tipo, s.lado, s.titulo, s.detalle, s.marcador && `${s.marcador.local}-${s.marcador.visita}`]), [
    ['amarilla', 'local', 'Pavard', undefined, undefined],
    ['gol', 'visita', 'Isaksen', 'De cabeza · Asistencia: Rovella', '0-1'],
    ['cambio', 'local', 'Entra Diouf', 'Sale Dimarco', undefined],
    ['gol', 'local', 'Gila', 'En propia puerta', '1-1'],
    ['penal-fallado', 'visita', 'Zaccagni', 'Penal atajado', undefined],
    ['gol', 'visita', 'Pedro', 'Penal convertido', undefined],
  ]);
  assert.deepEqual(d.estadisticas, [
    { nombre: 'Posesión', local: '62%', visita: '38%', parte: 0.621 },
    { nombre: 'Córners', local: '7', visita: '1', parte: 0.875 },
  ]);
  assert.deepEqual(d.periodos, [{ nombre: '1T', local: '0', visita: '1' }, { nombre: '2T', local: '1', visita: '0' }]);
  assert.equal(d.alineaciones, null);
});

test('partido de NHL: goles con asistencias, penalidades en español y prórroga', () => {
  const r: ResumenEspn = {
    plays: [
      { type: { text: 'Hit' }, period: { number: 1 }, team: { id: '1' } },
      { type: { text: 'Tripping', penaltyMinutes: '2' }, period: { number: 2 }, clock: { displayValue: '5:03' }, team: { id: '2' }, participants: p('Thomas', 'Desharnais') },
      { type: { text: 'Goal' }, scoringPlay: true, period: { number: 2 }, clock: { displayValue: '7:31' }, team: { id: '1' }, strength: { abbreviation: 'power-play' }, participants: [{ type: 'scorer', athlete: { displayName: 'Leonard' } }, { type: 'assister', athlete: { displayName: 'Fehervary' } }] },
      { type: { text: 'Goal' }, scoringPlay: true, period: { number: 4 }, clock: { displayValue: '0:36' }, team: { id: '1' }, participants: [{ type: 'scorer', athlete: { displayName: 'Larkin' } }] },
    ],
    boxscore: { teams: [
      { team: { id: '1' }, statistics: [{ name: 'powerPlayGoals', displayValue: '1' }, { name: 'powerPlayOpportunities', displayValue: '3' }] },
      { team: { id: '2' }, statistics: [{ name: 'powerPlayGoals', displayValue: '0' }, { name: 'powerPlayOpportunities', displayValue: '2' }] },
    ] },
  };
  const d = leerPartido(pick({ deporte: 'hockey' }), '1', r);
  assert.deepEqual(d.sucesos.map((s) => [s.momento, s.titulo, s.detalle]), [
    ['2.º · 5:03', 'Thomas', '2 min · zancadilla'],
    ['2.º · 7:31', 'Leonard', 'Con un jugador más · Asistencia: Fehervary'],
    ['Prórroga · 0:36', 'Larkin', undefined],
  ]);
  assert.deepEqual(d.sucesos[2].marcador, { local: 2, visita: 0 });
  assert.deepEqual(d.estadisticas[0], { nombre: 'Goles con un jugador más', local: '1 de 3', visita: '0 de 2', parte: 1 });
});

test('un resumen vacío no rompe nada', () => {
  assert.deepEqual(leerPartido(pick(), '1', {}), { sucesos: [], estadisticas: [], periodos: [], alineaciones: null });
});

test('el botón cambia con el partido', () => {
  const v = (fase: EnVivo['fase'], x = {}) => ({ fase, marcador: { local: 0, visita: 0 }, reloj: '', ...x }) as EnVivo;
  assert.equal(textoBoton(pick(), null), 'Ver por qué');
  assert.equal(textoBoton(pick(), v('antes')), 'Ver por qué');
  assert.equal(textoBoton(pick(), v('jugando')), 'Ver partido en vivo');
  assert.equal(textoBoton(pick(), v('final')), 'Ver resumen');
  assert.equal(textoBoton(pick({ estado: 'acertado' }), null), 'Ver resumen');
  assert.equal(textoBoton(pick(), v('jugando', { suspendido: true })), 'Ver por qué');
});
