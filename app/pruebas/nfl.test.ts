import assert from 'node:assert/strict';
import { test } from 'node:test';
import { decidir } from '../src/logica/automatico.ts';
import { comoSeDecidio } from '../src/logica/decision.ts';
import { comoVa, rutaEspn } from '../src/logica/envivo.ts';
import { leerPartido, type ResumenEspn } from '../src/logica/partido.ts';
import { leerPick, type Pick } from '../src/logica/picks.ts';

const pick = (c: Partial<Pick> = {}) => ({
  id: 'x', inicio: '2026-12-24T20:15', deporte: 'americano', competicion: 'NFL', partido: 'Philadelphia Eagles vs Houston Texans', pick: 'Menos de 39.5 puntos',
  tipo: 'premium', probabilidad: 61, cuotaVista: 1.51, cuotaMinima: 1.5, porQue: ['a'], aTenerEnCuenta: [], ligaEspn: 'nfl', regla: { tipo: 'otro' }, estado: 'pendiente', ...c,
}) as Pick;
const m = (local: number, visita: number) => ({ local, visita });

test('NFL: el pick del 24/12 se lee, se sigue y se decide', () => {
  assert.equal(leerPick(pick())?.deporte, 'americano');
  assert.equal(rutaEspn(pick()), 'football/nfl');
  assert.equal(decidir(pick(), { fase: 'jugando', marcador: m(20, 19) }), null);
  assert.deepEqual(decidir(pick(), { fase: 'jugando', marcador: m(21, 19) }), { estado: 'fallado', adelantado: true, marcador: m(21, 19) });
  assert.equal(decidir(pick(), { fase: 'final', marcador: m(20, 19) })?.estado, 'acertado');
  // La prórroga cuenta.
  assert.equal(decidir(pick(), { fase: 'final', prorroga: true, reglamentario: m(19, 19), marcador: m(22, 19) })?.estado, 'fallado');
  assert.equal(comoVa(pick(), m(10, 7), 'jugando')?.texto, 'Por ahora va bien');
  assert.equal(comoSeDecidio(pick({ estado: 'acertado', marcador: m(20, 10) })), '30 puntos en total · necesitaba 39 o menos ✓');
});

test('NFL: anotaciones en español, destacados y estadísticas', () => {
  const j = (text: string, tipo: string, h: number, a: number, id: string, n = 1) => ({ text, scoringType: { name: tipo }, homeScore: h, awayScore: a, team: { id }, period: { number: n }, clock: { displayValue: '6:58' } });
  const est = (id: string, y: string, t: string, pos: string) => ({ team: { id }, statistics: [{ name: 'totalYards', displayValue: y }, { name: 'thirdDownEff', displayValue: t }, { name: 'totalPenaltiesYards', displayValue: '4-35' }, { name: 'possessionTime', displayValue: pos }] });
  const r: ResumenEspn = {
    scoringPlays: [
      j("Ka'imi Fairbairn 57 Yd Field Goal ", 'field-goal', 3, 0, '1'), j('Justice Hill 3 Yd Rush (Riley Patterson Kick)', 'touchdown', 3, 7, '2'),
      j('Zay Flowers 75 Yd pass from Jacoby Brissett (Riley Patterson Kick)', 'touchdown', 3, 14, '2'), j('Roquan Smith 20 Yd Interception Return', 'touchdown', 3, 20, '2', 5), j('Team Safety', 'safety', 5, 20, '1'),
    ],
    boxscore: { teams: [est('1', '379', '2-12', '28:33'), est('2', '300', '6-14', '31:27')],
      players: [{ team: { id: '2' }, statistics: [{ name: 'passing', keys: ['passingYards', 'passingTouchdowns'], athletes: [{ athlete: { displayName: 'A' }, stats: ['20', '0'] }, { athlete: { displayName: 'Jacoby Brissett' }, stats: ['251', '1'] }] }] }] },
    header: { competitions: [{ competitors: [{ id: '1', homeAway: 'home' }, { id: '2', homeAway: 'away' }] }] },
  };
  const d = leerPartido(pick(), '1', r);
  assert.deepEqual(d.sucesos.map((s) => [s.lado, s.momento, s.titulo, s.detalle, `${s.marcador!.local}-${s.marcador!.visita}`]), [
    ['local', '1.º · 6:58', "Ka'imi Fairbairn", 'Gol de campo de 57 yardas', '3-0'],
    ['visita', '1.º · 6:58', 'Justice Hill', 'Touchdown · carrera de 3 yardas · más punto extra', '3-7'],
    ['visita', '1.º · 6:58', 'Zay Flowers', 'Touchdown · pase de 75 yardas de Jacoby Brissett · más punto extra', '3-14'],
    ['visita', 'Prórroga · 6:58', 'Roquan Smith', 'Touchdown · 20 yardas', '3-20'],
    ['local', '1.º · 6:58', 'Safety', '2 puntos para la defensa', '5-20'],
  ]);
  assert.deepEqual(d.estadisticas.map((x) => [x.nombre, x.local, x.visita]), [['Yardas totales', '379', '300'], ['Terceros intentos logrados', '2 de 12', '6 de 14'], ['Castigos', '4', '4'], ['Tiempo con el balón', '28:33', '31:27']]);
  assert.deepEqual(d.destacados, [{ titulo: 'Pases', local: undefined, visita: { nombre: 'Jacoby Brissett', datos: '251 yardas · 1 TD' } }]);
});
