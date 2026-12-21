import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { leerArchivo, resumen, picksDelHistorial, diaConOcultos, premiumDelDiaCantidad } from '../src/logica/picks.ts';
import { HISTORIAL_DESDE, correoTapado, extraAFirebase, inicioDelDia, juntar, pickExtra, publicoAFirebase, publicoDeFirebase, repartir } from '../src/logica/nube.ts';

const archivo = leerArchivo(readFileSync(new URL('../../datos/picks.json', import.meta.url), 'utf8'))!;
const dias = repartir(archivo);
const publicos = Object.fromEntries([...dias].map(([d, { publico }]) => [d, publicoDeFirebase(publicoAFirebase(publico) as unknown as Record<string, unknown>)]));
const todos = [...dias.values()];

test('no se sube nada anterior al 10/12 ni ningún pick oculto', () => {
  assert.ok([...dias.keys()].every((d) => d >= HISTORIAL_DESDE));
  const subidos = todos.flatMap(({ publico, premium }) => [...publico.gratis, ...publico.resultados, ...premium.premium]);
  assert.ok(subidos.every((p) => !('ocultoEnHistorial' in p)));
  const ocultos = new Set(archivo.picks.filter((p) => p.ocultoEnHistorial).map((p) => p.id));
  assert.ok(subidos.every((p) => !ocultos.has(p.id)));
});

test('el documento público nunca lleva Premium pendientes', () => {
  for (const { publico } of todos) {
    assert.ok(publico.gratis.every((p) => p.tipo === 'gratis'));
    assert.ok(publico.resultados.every((p) => p.tipo === 'premium' && p.estado !== 'pendiente'));
  }
});

test('el historial en Firebase da los mismos números que la app hoy', () => {
  const hoy = '2026-12-31';
  // Los Premium pendientes no son públicos (no se revelan antes de jugarse): se comparan sin ellos.
  const sinPremiumPendientes = { ...archivo, picks: archivo.picks.filter((p) => !(p.tipo === 'premium' && p.estado === 'pendiente')) };
  const antes = resumen(picksDelHistorial(sinPremiumPendientes), hoy);
  const despues = resumen(picksDelHistorial(juntar(publicos, null)), hoy);
  assert.deepEqual(despues, antes);
});

test('cada día se publica a las 00:00 de Ecuador', () => {
  assert.equal(new Date(inicioDelDia('2026-12-21')).toISOString(), '2026-12-21T05:00:00.000Z');
  for (const [dia, { publico, premium }] of dias) {
    assert.equal(publico.publicarDesde, inicioDelDia(dia));
    assert.equal(premium.publicarDesde, inicioDelDia(dia));
  }
});

test('sin Premium: se sabe cuántos hay hoy, pero no cuáles', () => {
  const dia = [...dias.keys()].at(-1)!;
  const sinPremium = juntar({ [dia]: { ...publicos[dia], resultados: [] } }, null);
  assert.equal(sinPremium.picks.filter((p) => p.tipo === 'premium').length, 0);
  assert.equal(premiumDelDiaCantidad(sinPremium, dia), dias.get(dia)!.premium.premium.length);
});

test('con Premium: los del día se ven una sola vez', () => {
  const dia = [...dias.keys()].at(-1)!;
  const conPremium = juntar(publicos, dias.get(dia)!.premium.premium, dia);
  const ids = conPremium.picks.map((p) => p.id);
  assert.equal(new Set(ids).size, ids.length);
});

test('los días con picks retirados siguen marcados', () => {
  assert.equal(diaConOcultos(juntar(publicos, null), '2026-12-13'), true);
  assert.equal(diaConOcultos(juntar(publicos, null), '2026-12-16'), false);
});

test('marca de agua con el correo tapado', () => {
  assert.equal(correoTapado('ivan@gmail.com'), 'iv***@gmail.com');
});

test('marcar un gratis cambia solo ese pick', async () => {
  const { marcar } = await import('../src/logica/nube.ts');
  const [dia, { publico, premium }] = [...dias].at(-1)!;
  const pendiente = { ...publico.gratis[0], estado: 'pendiente' as const, resultado: undefined };
  const antes = { gratis: [pendiente, ...publico.gratis.slice(1)], resultados: publico.resultados, premium: premium.premium };
  const despues = marcar(antes, pendiente.id, { estado: 'acertado', marcador: { local: 2, visita: 1 } }, 5);
  assert.equal(despues.gratis[0].estado, 'acertado');
  assert.equal(despues.gratis[0].resultado, pendiente.pick.includes('goles') ? 'Terminó 2-1 · 3 goles' : 'Terminó 2-1');
  assert.deepEqual(despues.gratis[0].marcador, { local: 2, visita: 1 });
  assert.equal((despues.gratis[0] as unknown as { marcadoEn: number }).marcadoEn, 5);
  assert.deepEqual(despues.resultados, antes.resultados);
  assert.deepEqual(despues.premium, antes.premium);
  assert.ok(dia);
});

test('un Premium marcado pasa al Historial público, y sale si vuelve a pendiente', async () => {
  const { marcar } = await import('../src/logica/nube.ts');
  const p = { ...todos.find((d) => d.premium.premium.length > 0)!.premium.premium[0], estado: 'pendiente' as const };
  const base = { gratis: [], resultados: [], premium: [p] };
  const fallado = marcar(base, p.id, { estado: 'fallado', marcador: { local: 1, visita: 1 } });
  assert.equal(fallado.resultados.length, 1);
  assert.equal(fallado.resultados[0].estado, 'fallado');
  assert.equal(fallado.premium[0].estado, 'fallado');
  // Sin goles, se queda el resultado que ya tenía.
  const otraVez = marcar(fallado, p.id, { estado: 'acertado' });
  assert.equal(otraVez.resultados.length, 1);
  assert.equal(otraVez.resultados[0].resultado, fallado.resultados[0].resultado);
  const deshecho = marcar(otraVez, p.id, { estado: 'pendiente', marcador: { local: 3, visita: 0 } });
  assert.equal(deshecho.resultados.length, 0);
  assert.equal(deshecho.premium[0].resultado, undefined);
  assert.equal(deshecho.premium[0].marcador, undefined);
  assert.throws(() => marcar(base, 'no-existe', { estado: 'acertado' }));
});

test('el texto del marcador y los equipos', async () => {
  const { textoDelMarcador, equipos } = await import('../src/logica/picks.ts');
  assert.equal(textoDelMarcador('Más de 2.5 goles', { local: 3, visita: 1 }), 'Terminó 3-1 · 4 goles');
  assert.equal(textoDelMarcador('Rayo gana', { local: 3, visita: 2 }), 'Terminó 3-2');
  assert.deepEqual(equipos('Rayo Vallecano vs Málaga'), ['Rayo Vallecano', 'Málaga']);
});

test('pick extra: el 2.º Premium más probable del día, nunca el destacado', () => {
  for (const [dia, { premium }] of dias) {
    const extra = pickExtra(premium);
    if (premium.premium.length < 2) assert.equal(extra, null, dia);
    else {
      assert.equal(extra!.id, premium.premium[1].id, dia);
      assert.ok(premium.premium[0].probabilidad >= extra!.probabilidad, dia);
    }
    assert.equal(extraAFirebase(premium).publicar_desde.getTime(), premium.publicarDesde);
  }
  const d21 = dias.get('2026-12-21')!;
  assert.equal(pickExtra(d21.premium)?.id, '2026-12-21-chelsea-aston-goles');
});
