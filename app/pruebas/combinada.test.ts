import assert from 'node:assert/strict';
import { test } from 'node:test';
import { decidir } from '../src/logica/automatico.ts';
import { pickDeSeleccion } from '../src/logica/combinada.ts';
import { comoSeDecidio, marcadorDe } from '../src/logica/decision.ts';
import { rutaEspn } from '../src/logica/envivo.ts';
import { marcar, marcarSeleccion, repartir, pickExtra } from '../src/logica/nube.ts';
import { leerPick, premiumDeHoy, type Pick } from '../src/logica/picks.ts';

const crudo = {
  id: 'c', inicio: '2027-01-02T10:00', deporte: 'futbol', competicion: 'Premier League + LaLiga', partido: 'Arsenal vs Ipswich + Espanyol vs Barcelona',
  pick: 'Arsenal: más de 1.5 goles + Espanyol-Barcelona: más de 2.5 goles', tipo: 'premium', probabilidad: null, cuotaVista: 1.56, cuotaMinima: 1.5,
  porQue: ['a'], aTenerEnCuenta: [], estado: 'pendiente', regla: { tipo: 'otro' },
  combinada: {
    titulo: 'Combinada especial', nota: 'Tienen que cumplirse los dos picks',
    selecciones: [
      { inicio: '2027-01-02T10:00', deporte: 'futbol', competicion: 'Premier League', partido: 'Arsenal vs Ipswich', local: 'Arsenal', visita: 'Ipswich', pick: 'Arsenal: más de 1.5 goles', regla: { tipo: 'otro' }, cuota: 1.25 },
      { inicio: '2027-01-02T15:00', deporte: 'futbol', competicion: 'LaLiga', partido: 'Espanyol vs Barcelona', local: 'Espanyol', visita: 'Barcelona', pick: 'Más de 2.5 goles en el partido', regla: { tipo: 'total_goles', linea: 2.5, lado: 'mas' }, cuota: 1.25 },
    ],
  },
};
const suelto = (id: string, probabilidad: number) => leerPick({ ...crudo, id, combinada: undefined, probabilidad, pick: 'Más de 2.5 goles', partido: 'A vs B' })!;
const c = leerPick(crudo) as Pick;
const dia = () => ({ gratis: [], resultados: [], premium: [c, suelto('x', 61)] });

test('sin probabilidad solo se acepta una combinada completa', () => {
  assert.equal(c.combinada?.selecciones.length, 2);
  assert.equal(leerPick({ ...crudo, combinada: undefined }), null);
  assert.equal(leerPick({ ...crudo, combinada: { ...crudo.combinada, selecciones: [crudo.combinada.selecciones[0]] } }), null);
});

test('va primera, no toma el lugar del pick extra y se guarda sin probabilidad', () => {
  assert.deepEqual(premiumDeHoy([suelto('y', 59), suelto('x', 61), c], '2027-01-02').map((p) => p.id), ['c', 'x', 'y']);
  const d = repartir({ actualizado: '', premiumDesbloqueado: true, basquetEnLaManana: [], picks: [suelto('y', 59), suelto('x', 61), c] }).get('2027-01-02')!;
  assert.equal(pickExtra(d.premium)?.id, 'x');
  assert.equal(d.premium.premium[0].probabilidad as unknown, null);
  assert.ok(!JSON.stringify(d).includes('undefined'));
});

test('no se sigue ni se decide entera; cada pick, sí', () => {
  assert.equal(rutaEspn(c), null);
  assert.equal(decidir(c, { fase: 'final', marcador: { local: 3, visita: 3 } }), null);
  const [a, b] = [pickDeSeleccion(c, 0), pickDeSeleccion(c, 1)];
  assert.equal(rutaEspn(a), 'soccer/eng.1');
  assert.equal(rutaEspn(b), 'soccer/esp.1');
  assert.equal(decidir(a, { fase: 'final', marcador: { local: 1, visita: 3 } })?.estado, 'fallado');
  assert.equal(decidir(a, { fase: 'final', marcador: { local: 2, visita: 0 } })?.estado, 'acertado');
  assert.equal(decidir(b, { fase: 'final', marcador: { local: 1, visita: 2 } })?.estado, 'acertado');
});

test('se acierta solo con los dos', () => {
  let d = marcarSeleccion(dia(), 'c', 0, { estado: 'acertado', marcador: { local: 2, visita: 0 } }, 1);
  assert.equal(d.premium[0].estado, 'pendiente');
  assert.equal(d.resultados.length, 0);
  d = marcarSeleccion(d, 'c', 1, { estado: 'acertado', marcador: { local: 1, visita: 3 } }, 2);
  const p = d.resultados[0];
  assert.equal(p.estado, 'acertado');
  assert.equal(p.resultado, 'Arsenal vs Ipswich 2-0 · Espanyol vs Barcelona 1-3');
  assert.equal(comoSeDecidio(p), 'Se cumplieron los 2 picks ✓');
  assert.equal(marcadorDe(p), null);
  // Gol anulado: vuelve a pendiente y sale de resultados.
  d = marcarSeleccion(d, 'c', 1, { estado: 'pendiente' }, 3);
  assert.equal(d.premium[0].estado, 'pendiente');
  assert.equal(d.resultados.length, 0);
});

test('con uno fallado, falla; y el otro partido ya no la cambia', () => {
  let d = marcarSeleccion(dia(), 'c', 0, { estado: 'fallado', marcador: { local: 1, visita: 0 } }, 1);
  assert.equal(d.resultados[0].estado, 'fallado');
  assert.match(comoSeDecidio(d.resultados[0])!, /^No se cumplió: Arsenal vs Ipswich · Arsenal: más de 1\.5 goles ✗$/);
  d = marcarSeleccion(d, 'c', 1, { estado: 'acertado', marcador: { local: 0, visita: 3 } }, 2);
  assert.equal(d.resultados[0].estado, 'fallado');
  assert.equal(d.resultados.length, 1);
});

test('si Iván la marcó a mano, se respeta', () => {
  const d = marcarSeleccion(marcar(dia(), 'c', { estado: 'anulado' }, 1), 'c', 0, { estado: 'acertado', marcador: { local: 2, visita: 0 } }, 2);
  assert.equal(d.premium[0].estado, 'anulado');
  assert.equal(d.premium[0].combinada?.selecciones[0].estado, 'acertado');
});
