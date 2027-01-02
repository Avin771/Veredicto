import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loVe, paso, textoDelAviso, textoPicksDelDia, leerConteos, saludoAnoNuevo, textoDeCombinada } from '../partidos.js';

const pick = (c = {}) => ({ id: 'x', inicio: '2026-12-21T12:00', deporte: 'futbol', partido: 'Chelsea vs Aston Villa', pick: 'Más de 2.5 goles', tipo: 'gratis', probabilidad: 60, estado: 'pendiente', ...c });
const vivo = (fase, l, v, extra = {}) => ({ fase, marcador: { local: l, visita: v }, reloj: fase === 'final' ? 'Final' : "67'", ...extra });

test('aviso de inicio una sola vez, y no si ya iba avanzado cuando lo vimos', () => {
  let r = paso(pick(), vivo('antes', 0, 0));
  assert.deepEqual(r.avisos, []);
  r = paso(pick(), vivo('jugando', 0, 0), r.seg);
  assert.deepEqual(r.avisos.map((a) => a.tipo), ['inicio']);
  r = paso(pick(), vivo('jugando', 0, 0), r.seg);
  assert.deepEqual(r.avisos, []);
  assert.deepEqual(paso(pick(), vivo('jugando', 1, 0)).avisos, []); // primera vez que lo vemos ya jugando
});

test('gol: avisa quién marcó; no en básquet', () => {
  const r = paso(pick(), vivo('jugando', 1, 0), { fase: 'jugando', marcador: { local: 0, visita: 0 }, inicioAvisado: true });
  assert.deepEqual(r.avisos, [{ tipo: 'gol', quien: 'local' }]);
  const b = paso(pick({ deporte: 'basquet', pick: 'Menos de 230.5 puntos' }), vivo('jugando', 50, 48), { fase: 'jugando', marcador: { local: 40, visita: 40 }, inicioAvisado: true });
  assert.deepEqual(b.avisos, []);
});

test('gol anulado con el pick en juego: se avisa', () => {
  const r = paso(pick(), vivo('jugando', 0, 0), { fase: 'jugando', marcador: { local: 1, visita: 0 }, inicioAvisado: true });
  assert.deepEqual(r.avisos, [{ tipo: 'gol', anulado: true }]);
  assert.equal(textoDelAviso(r.avisos[0], pick(), vivo('jugando', 0, 0)).titulo, 'Gol anulado: Chelsea 0-0 Aston Villa');
});

test('más de 2.5: el 3.er gol se confirma en la revisión siguiente (por el VAR)', () => {
  const seg = { fase: 'jugando', marcador: { local: 2, visita: 0 }, inicioAvisado: true };
  const r1 = paso(pick(), vivo('jugando', 2, 1), seg, 1000);
  assert.equal(r1.marca, null);
  assert.deepEqual(r1.seg.pendiente, { estado: 'acertado', desde: 1000 });
  const medio = paso(pick(), vivo('jugando', 2, 1), r1.seg, 21_000);
  assert.equal(medio.marca, null);
  const r2 = paso(pick(), vivo('jugando', 2, 1), medio.seg, 41_000);
  assert.deepEqual(r2.marca, { estado: 'acertado', marcador: { local: 2, visita: 1 } });
  assert.deepEqual(r2.avisos, [{ tipo: 'resultado', estado: 'acertado' }]);
  // Gol anulado entre las dos revisiones: no se marca.
  const r3 = paso(pick(), vivo('jugando', 2, 0), r1.seg);
  assert.equal(r3.marca, null);
  assert.equal(r3.seg.pendiente, null);
  // Al terminar, se pone el marcador final sin volver a avisar.
  const r4 = paso(pick({ estado: 'acertado' }), vivo('final', 3, 1), r2.seg);
  assert.deepEqual(r4.marca, { estado: 'acertado', marcador: { local: 3, visita: 1 }, soloMarcador: true });
  assert.deepEqual(r4.avisos, [{ tipo: 'gol', quien: 'local' }]); // el gol final sí se avisa, el resultado no se repite
  assert.equal(paso(pick({ estado: 'acertado' }), vivo('final', 3, 1), r4.seg).marca, null);
});

test('gol anulado después de marcar: vuelve a quedar en juego', () => {
  const ya = pick({ estado: 'acertado' });
  const seg = { fase: 'jugando', marcador: { local: 2, visita: 1 }, marcadoCon: { local: 2, visita: 1 }, inicioAvisado: true, adelantado: true, cerrado: false };
  const r1 = paso(ya, vivo('jugando', 2, 0), seg, 1000);
  assert.equal(r1.marca, null); // puede ser un error de un momento
  assert.equal(paso(ya, vivo('jugando', 2, 1), r1.seg, 21_000).seg.anuladoDesde, null);
  const r2 = paso(ya, vivo('jugando', 2, 0), r1.seg, 41_000);
  assert.deepEqual(r2.marca, { estado: 'pendiente', antes: 'acertado' });
  assert.equal(textoDelAviso(r2.avisos[0], ya, vivo('jugando', 2, 0)).titulo, 'Gol anulado: Chelsea 2-0 Aston Villa');
  // Se anuló y terminó enseguida: queda el resultado correcto.
  const fin = paso(ya, vivo('final', 2, 0), seg, 1000);
  assert.deepEqual(fin.marca, { estado: 'fallado', marcador: { local: 2, visita: 0 }, antes: 'acertado' });
  // Marcado a mano por Iván: no se toca.
  assert.equal(paso(ya, vivo('jugando', 2, 0), { marcador: { local: 2, visita: 0 } }, 99_000).marca, null);
});

test('NHL: se marca a los 5 segundos y se corrige igual de rápido', () => {
  const p = pick({ deporte: 'hockey', pick: 'Más de 5.5 goles' });
  const seg = { fase: 'jugando', marcador: { local: 3, visita: 2 }, inicioAvisado: true };
  const r1 = paso(p, vivo('jugando', 3, 3), seg, 0);
  assert.equal(r1.marca, null);
  const r2 = paso(p, vivo('jugando', 3, 3), r1.seg, 5000);
  assert.equal(r2.marca.estado, 'acertado');
  const ya = { ...p, estado: 'acertado' };
  const r3 = paso(ya, vivo('jugando', 3, 2), r2.seg, 10_000);
  assert.equal(r3.marca, null);
  assert.deepEqual(paso(ya, vivo('jugando', 3, 2), r3.seg, 15_000).marca, { estado: 'pendiente', antes: 'acertado' });
});

test('al final se marca enseguida; suspendido no se marca', () => {
  const r = paso(pick(), vivo('final', 1, 0), { fase: 'jugando', marcador: { local: 1, visita: 0 }, inicioAvisado: true });
  assert.deepEqual(r.marca, { estado: 'fallado', marcador: { local: 1, visita: 0 } });
  assert.equal(paso(pick(), vivo('final', 3, 0, { suspendido: true }), {}).marca, null);
});

test('textos de los avisos', () => {
  const p = pick();
  assert.deepEqual(textoDelAviso({ tipo: 'inicio' }, p, vivo('jugando', 0, 0)), { titulo: 'Empezó Chelsea vs Aston Villa', cuerpo: 'Tu pick: Más de 2.5 goles' });
  assert.deepEqual(textoDelAviso({ tipo: 'gol', quien: 'visita' }, p, vivo('jugando', 1, 1)), { titulo: '⚽ ¡Gol de Aston Villa! Chelsea 1-1 Aston Villa', cuerpo: "67' · Tu pick: Más de 2.5 goles · Falta 1 gol" });
  assert.equal(textoDelAviso({ tipo: 'resultado', estado: 'acertado' }, p, vivo('final', 2, 1)).titulo, 'Tu pick acertó ✅');
  assert.deepEqual(textoPicksDelDia([pick({ probabilidad: 58 })], [pick({ probabilidad: 63 }), pick({ probabilidad: 61 })], true), { titulo: 'Ya salieron los picks de hoy', cuerpo: '3 picks · el más probable al 63%' });
  assert.equal(textoPicksDelDia([pick({ probabilidad: 58 })], [], false).cuerpo, '1 pick gratis · el más probable al 58%');
});

test('quién ve cada pick', () => {
  const gratis = { tipo: 'gratis' };
  const prem = { tipo: 'premium', dia: '2026-12-21', esExtra: false };
  const extra = { tipo: 'premium', dia: '2026-12-21', esExtra: true };
  assert.equal(loVe(gratis, { premium: false }), true);
  assert.equal(loVe(prem, { premium: false, extra: '2026-12-21' }), false);
  assert.equal(loVe(extra, { premium: false, extra: '2026-12-21' }), true);
  assert.equal(loVe(extra, { premium: false, extra: '2026-12-20' }), false);
  assert.equal(loVe(prem, { premium: true }), true);
});

test('NBA: puntos de un equipo, sin avisar cada canasta ni guardar el marcador en juego', () => {
  const p = pick({ deporte: 'basquet', partido: 'Phoenix Suns vs Indiana Pacers', pick: 'Suns: más de 111.5 puntos', regla: { tipo: 'otro' } });
  const seg = { fase: 'jugando', inicioAvisado: true };
  const r0 = paso(p, vivo('jugando', 100, 90), seg, 0);
  assert.deepEqual(r0, { seg: { ...seg, pendiente: null }, avisos: [], marca: null });
  const r1 = paso(p, vivo('jugando', 112, 90), r0.seg, 5000);
  assert.equal(r1.marca, null); // espera por si revisan la canasta
  const r2 = paso(p, vivo('jugando', 114, 92), r1.seg, 45_000);
  assert.equal(r2.marca.estado, 'acertado');
  assert.equal(textoDelAviso(r2.avisos[0], p, vivo('jugando', 114, 92)).titulo, 'Tu pick acertó ✅');
  const r3 = paso({ ...p, estado: 'acertado' }, vivo('final', 120, 101), r2.seg, 90_000);
  assert.equal(r3.marca.soloMarcador, true);
  assert.deepEqual(r3.seg.marcador, { local: 120, visita: 101 });
});

const resumen = (a, b, jugadas) => ({
  boxscore: { teams: [['1', a], ['2', b]].map(([id, [c, am, ro]]) => ({ team: { id }, statistics: [['wonCorners', c], ['totalShots', 9], ['yellowCards', am], ['redCards', ro]].map(([name, v]) => ({ name, displayValue: String(v) })) })) },
  keyEvents: jugadas.map(([id, tipo]) => ({ team: { id }, type: { type: tipo } })),
});

test('conteos de ESPN: la roja vale entre 1 y 2; sin estadísticas no hay conteo', () => {
  // La 2.ª amarilla viene como una sola roja en las jugadas.
  const r = leerConteos(resumen([5, 1, 1], [4, 1, 0], [['1', 'yellow-card'], ['1', 'red-card'], ['2', 'yellow-card']]), '1');
  assert.deepEqual(r.corners, { local: 5, visita: 4 });
  assert.deepEqual(r.tarjetas, { min: { local: 2, visita: 1 }, max: { local: 3, visita: 1 } });
  const sin = leerConteos({ boxscore: { teams: [{ team: { id: '1' } }, { team: { id: '2' } }] }, keyEvents: [] }, '1');
  assert.deepEqual([sin.corners, sin.tarjetas], [undefined, undefined]);
  assert.deepEqual(leerConteos(null, '1'), {});
});

test('córners: se marca con la cuenta, se actualiza al final y se corrige si ESPN la cambia', () => {
  const p = pick({ pick: 'Chelsea: más de 5.5 córners', regla: { tipo: 'otro' } });
  const c = (n) => ({ corners: { local: n, visita: 2 } });
  const r1 = paso(p, vivo('jugando', 0, 0, c(6)), { fase: 'jugando', inicioAvisado: true }, 0);
  const r2 = paso(p, vivo('jugando', 0, 0, c(6)), r1.seg, 60_000);
  assert.deepEqual(r2.marca, { estado: 'acertado', marcador: { local: 0, visita: 0 }, conteo: 6 });
  const ya = { ...p, estado: 'acertado', conteo: 6 };
  assert.deepEqual(paso(ya, vivo('final', 0, 0, c(9)), r2.seg, 90_000).marca, { estado: 'acertado', marcador: { local: 0, visita: 0 }, conteo: 9, soloMarcador: true });
  const mal = paso(ya, vivo('final', 0, 0, c(5)), r2.seg, 90_000);
  assert.deepEqual([mal.marca.estado, mal.marca.conteo, mal.marca.antes], ['fallado', 5, 'acertado']);
});

test('0 córners y 0 remates en los dos equipos es "sin dato", no un cero real', () => {
  const r = resumen([0, 1, 0], [0, 0, 0], [['1', 'yellow-card']]);
  for (const t of r.boxscore.teams) t.statistics.find((x) => x.name === 'totalShots').displayValue = '0';
  const c = leerConteos(r, '1');
  assert.deepEqual([c.corners, c.remates], [undefined, undefined]);
  assert.deepEqual(c.tarjetas.min, { local: 1, visita: 0 });
});

test('saludo de Año Nuevo: solo el 31/12/2026 de 23:30 a 23:59, hora de Ecuador', () => {
  assert.equal(saludoAnoNuevo(Date.parse('2026-12-31T23:29:59-05:00')), null);
  assert.match(saludoAnoNuevo(Date.parse('2026-12-31T23:30:00-05:00')).titulo, /Feliz Año Nuevo/);
  assert.equal(saludoAnoNuevo(Date.parse('2027-01-01T00:00:00-05:00')), null);
  assert.equal(saludoAnoNuevo(Date.parse('2027-12-31T23:30:00-05:00')), null);
});

test('avisos de una combinada: va 1 de 2, acertó, falló, y silencio si ya había fallado', () => {
  const s = pick({ partido: 'Arsenal vs Ipswich', pick: 'Arsenal: más de 1.5 goles' });
  const c = (estado, ...e) => ({ estado, combinada: { selecciones: e.map((x) => ({ estado: x })) } });
  const v = vivo('final', 2, 0);
  assert.equal(textoDeCombinada(s, v, c('pendiente'), c('pendiente', 'acertado', undefined)).titulo, 'Combinada: 1 de 2 ✅');
  assert.equal(textoDeCombinada(s, v, c('pendiente'), c('acertado', 'acertado', 'acertado')).titulo, 'Tu combinada acertó ✅');
  assert.equal(textoDeCombinada(s, v, c('pendiente'), c('fallado', 'fallado', undefined)).titulo, 'Tu combinada falló');
  assert.equal(textoDeCombinada(s, v, c('fallado'), c('fallado', 'fallado', 'acertado')), null);
});
