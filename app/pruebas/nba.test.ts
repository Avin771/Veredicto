import assert from 'node:assert/strict';
import { test } from 'node:test';
import { decidir } from '../src/logica/automatico.ts';
import { comoSeDecidio, lineaDeEquipo } from '../src/logica/decision.ts';
import { cadaCuanto, comoVa, relojEnEspanol } from '../src/logica/envivo.ts';
import { leerPartido, type ResumenEspn } from '../src/logica/partido.ts';
import type { Pick } from '../src/logica/picks.ts';

const pick = (c: Partial<Pick> = {}) => ({
  id: 'x', inicio: '2026-12-23T21:00', deporte: 'basquet', competicion: 'NBA', partido: 'Phoenix Suns vs Indiana Pacers', pick: 'Suns: más de 111.5 puntos',
  regla: { tipo: 'otro' }, estado: 'pendiente', ...c,
}) as Pick;
const m = (local: number, visita: number) => ({ local, visita });

test('NBA: puntos de un equipo, con los picks reales del 23/12', () => {
  assert.equal(decidir(pick(), { fase: 'jugando', marcador: m(111, 90) }), null);
  assert.deepEqual(decidir(pick(), { fase: 'jugando', marcador: m(112, 90) }), { estado: 'acertado', adelantado: true, marcador: m(112, 90) });
  assert.equal(decidir(pick(), { fase: 'final', marcador: m(111, 130) })?.estado, 'fallado');
  const minnesota = pick({ partido: 'Milwaukee Bucks vs Minnesota Timberwolves', pick: 'Timberwolves: más de 117.5 puntos' });
  assert.equal(decidir(minnesota, { fase: 'final', marcador: m(130, 117) })?.estado, 'fallado');
  assert.equal(decidir(minnesota, { fase: 'final', marcador: m(90, 118) })?.estado, 'acertado');
  const heat = pick({ partido: 'Miami Heat vs Chicago Bulls', pick: 'Heat: más de 120.5 puntos' });
  assert.equal(decidir(heat, { fase: 'final', marcador: m(121, 100) })?.estado, 'acertado');
});

test('NBA: la prórroga cuenta', () => {
  const x = { fase: 'final' as const, prorroga: true, marcador: m(115, 112), reglamentario: m(105, 105) };
  assert.equal(decidir(pick(), x)?.estado, 'acertado');
  assert.equal(decidir(pick({ pick: 'Más de 220.5 puntos' }), x)?.estado, 'acertado');
});

test('NBA: los puntos de un jugador no se confunden con los del equipo', () => {
  for (const nombre of ['Devin Booker', 'Newton', 'Phoenix Booker']) assert.equal(lineaDeEquipo(pick({ pick: `${nombre}: más de 27.5 puntos` })), null, nombre);
  assert.equal(lineaDeEquipo(pick({ partido: 'New York Knicks vs Utah Jazz', pick: 'Newman: más de 10.5 puntos' })), null);
  assert.equal(lineaDeEquipo(pick({ partido: 'Philadelphia 76ers vs Houston Rockets', pick: '76ers: más de 110.5 puntos' }))?.equipo, 'local');
});

test('NBA: cómo va y cómo se decidió', () => {
  assert.deepEqual(comoVa(pick(), m(84, 90), 'jugando'), { texto: 'Suns lleva 84 de 112 puntos', bien: false, barra: 84 / 112 });
  assert.equal(comoVa(pick(), m(112, 90), 'jugando')?.texto, 'Ya se cumple ✓');
  assert.equal(comoVa(pick(), m(100, 90), 'final')?.texto, 'No llegó ✗');
  assert.equal(comoSeDecidio(pick({ estado: 'acertado', marcador: m(119, 101) })), 'Suns hizo 119 puntos · necesitaba 112 o más ✓');
  assert.equal(comoSeDecidio(pick({ deporte: 'futbol', partido: 'Sevilla vs Betis', pick: 'Sevilla: más de 1.5 goles', estado: 'fallado', marcador: m(1, 0) })), 'Sevilla hizo 1 gol · necesitaba 2 o más ✗');
  assert.equal(cadaCuanto(pick()), 5000);
});

test('NBA: reloj', () => {
  const r = (t: string) => relojEnEspanol(t, 'jugando', false);
  assert.equal(r('5:10 - 3rd'), '3.º cuarto 5:10');
  assert.equal(r('45.2 - 4th'), '4.º cuarto 45.2');
  assert.equal(r('End of 1st'), 'Fin del 1.º cuarto');
  assert.equal(r('Halftime'), 'Descanso');
  assert.equal(r('3:20 - OT'), 'Prórroga 3:20');
  assert.equal(r('3:20 - 2OT'), 'Prórroga 3:20');
});

test('NBA: canastas, jugadores y estadísticas (con el local del pick de visitante en ESPN)', () => {
  const jug = (id: string, n: string, pts: string, no = false) => ({ didNotPlay: no, athlete: { id, displayName: n, shortName: n }, stats: no ? [] : ['30', pts, '5', '7'] });
  const keys = ['minutes', 'points', 'rebounds', 'assists'];
  const e = (id: string, fg: string, reb: string) => ({ team: { id }, statistics: [{ name: 'fieldGoalsMade-fieldGoalsAttempted', displayValue: fg }, { name: 'totalRebounds', displayValue: reb }] });
  const r: ResumenEspn = {
    plays: [
      { type: { text: 'Jump Shot' }, scoringPlay: true, scoreValue: 3, homeScore: 0, awayScore: 3, team: { id: '1' }, period: { number: 1 }, clock: { displayValue: '11:40' }, participants: [{ athlete: { id: 'a' } }, { athlete: { id: 'b' } }], text: 'A makes (B assists)' },
      { type: { text: 'Jump Shot' }, scoringPlay: false, homeScore: 0, awayScore: 3 },
      { type: { text: 'Free Throw - 1 of 2' }, scoringPlay: true, scoreValue: 1, homeScore: 1, awayScore: 3, team: { id: '2' }, period: { number: 5 }, clock: { displayValue: '9.5' }, participants: [{ athlete: { id: 'c' } }] },
    ],
    boxscore: {
      teams: [e('1', '25-46', '27'), e('2', '20-50', '9')],
      players: [{ team: { id: '1' }, statistics: [{ keys, athletes: [jug('b', 'B', '4'), jug('a', 'A', '20'), jug('z', 'Z', '0', true)] }] }, { team: { id: '2' }, statistics: [{ keys, athletes: [jug('c', 'C', '9')] }] }],
    },
    header: { competitions: [{ competitors: [{ id: '2', homeAway: 'home', linescores: Array(5).fill({ displayValue: '20' }) }, { id: '1', homeAway: 'away', linescores: Array(5).fill({ displayValue: '25' }) }] }] },
  };
  const d = leerPartido(pick(), '1', r);
  assert.deepEqual(d.sucesos.map((s) => [s.lado, s.momento, s.titulo, s.detalle, `${s.marcador!.local}-${s.marcador!.visita}`]), [
    ['local', '1.º · 11:40', 'A', 'Triple · Asistencia: B', '3-0'],
    ['visita', 'Prórroga · 9.5', 'C', 'Tiro libre', '3-1'],
  ]);
  assert.deepEqual(d.periodos.map((x) => x.nombre), ['C1', 'C2', 'C3', 'C4', 'PR']);
  assert.deepEqual(d.jugadores!.local.map((j) => [j.nombre, j.puntos, j.asistencias]), [['A', '20', '7'], ['B', '4', '7']]);
  assert.deepEqual(d.estadisticas.map((x) => [x.nombre, x.local, x.visita]), [['Tiros de campo', '25 de 46', '20 de 50'], ['Rebotes', '27', '9']]);
  assert.equal(d.alineaciones, null);
});
