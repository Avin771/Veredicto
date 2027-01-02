// Servidor de compras de Veredicto (Firebase Functions).
// - verificarCompra: la app manda la compra; se comprueba con Google Play y se activa el Premium.
// - avisoPlay: Google avisa renovaciones, cancelaciones y reembolsos; se actualiza el Premium.
// - seguirPartidos: sigue en ESPN los partidos de los picks (en juego: NHL, NBA y NFL cada 5 segundos, el resto cada 20), los marca solos
//   y manda los avisos (picks del día, inicio, goles de fútbol y NHL, resultado).
// - saludar: el saludo de Año Nuevo del 31/12/2026 a las 23:30 (una sola vez). Después se puede borrar.
// Corre con la cuenta de servicio que Iván autorizó en Play Console.
import { createHash } from 'node:crypto';
import { setGlobalOptions } from 'firebase-functions/v2';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { onMessagePublished } from 'firebase-functions/v2/pubsub';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { getMessaging } from 'firebase-admin/messaging';
import { fechaEspn, leerEvento, marcar, marcarSeleccion, pickDeSeleccion, rutaEspn, urlEvento } from './app-logica.js';
import { diaEcuador, enVentana, loVe, necesitaEstadisticas, paso, textoDeCombinada, textoDelAviso, textoPicksDelDia, leerConteos, saludoAnoNuevo } from './partidos.js';
import { logger } from 'firebase-functions';
import { initializeApp } from 'firebase-admin/app';
import { Timestamp, getFirestore } from 'firebase-admin/firestore';
import { GoogleAuth } from 'google-auth-library';
import { PAQUETE, PRODUCTO, leerSuscripcion, nuevoPremium } from './logica.js';

setGlobalOptions({
  region: 'us-central1',
  serviceAccount: 'firebase-adminsdk-fbsvc@veredicto-ac70c.iam.gserviceaccount.com',
  maxInstances: 5,
});
initializeApp();
const db = getFirestore();
db.settings({ ignoreUndefinedProperties: true });
const google = new GoogleAuth({ scopes: ['https://www.googleapis.com/auth/androidpublisher'] });
const API = `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${PAQUETE}/purchases`;

/** Cada compra se guarda en compras/{huella del token}: así se sabe de quién es cuando llega un aviso. */
const refCompra = (token) => db.doc(`compras/${createHash('sha256').update(token).digest('hex')}`);

async function consultarPlay(token) {
  const cliente = await google.getClient();
  const r = await cliente.request({ url: `${API}/subscriptionsv2/tokens/${encodeURIComponent(token)}` });
  return r.data;
}

async function reconocer(token) {
  const cliente = await google.getClient();
  await cliente.request({ url: `${API}/subscriptions/${PRODUCTO}/tokens/${encodeURIComponent(token)}:acknowledge`, method: 'POST', data: {} });
}

/** Lee la compra en Play, la anota y actualiza el Premium de su dueño. */
async function aplicar(token, uid, correo) {
  const s = leerSuscripcion(await consultarPlay(token));
  if (!s) throw new HttpsError('invalid-argument', 'No es una compra de Veredicto Premium.');
  if (s.cuenta && s.cuenta !== uid) throw new HttpsError('permission-denied', 'Esta compra es de otra cuenta.');

  await db.runTransaction(async (t) => {
    const compra = await t.get(refCompra(token));
    if (compra.exists && compra.data().uid !== uid) throw new HttpsError('permission-denied', 'Esta compra es de otra cuenta.');
    const refPremium = db.doc(`premium/${correo}`);
    const actual = await t.get(refPremium);
    const antes = actual.exists ? { ...actual.data(), hasta: actual.data().hasta?.toMillis?.() ?? 0 } : null;
    const nuevo = nuevoPremium(antes, s);
    if (nuevo) t.set(refPremium, { hasta: Timestamp.fromMillis(nuevo.hasta), tipo: nuevo.tipo, ...(nuevo.plan ? { plan: nuevo.plan } : {}) });
    t.set(refCompra(token), {
      token, uid, correo, plan: s.plan, estado: s.estado, prueba: s.prueba,
      hasta: Timestamp.fromMillis(s.hasta), actualizado: Timestamp.now(),
    });
  });

  // Si no se reconoce en 3 días, Google devuelve el dinero solo.
  if (s.vigente && s.porReconocer) await reconocer(token).catch((e) => logger.warn('No se pudo reconocer', e.message));
  return s;
}

export const verificarCompra = onCall(async (pedido) => {
  const a = pedido.auth;
  const correo = a?.token.email?.toLowerCase();
  if (!a || !correo || a.token.email_verified !== true) throw new HttpsError('unauthenticated', 'Entra con tu cuenta para comprar.');
  const token = pedido.data?.token;
  if (typeof token !== 'string' || token.length < 10 || token.length > 1000) throw new HttpsError('invalid-argument', 'Compra no válida.');
  try {
    const s = await aplicar(token, a.uid, correo);
    logger.info('Compra verificada', { correo, plan: s.plan, estado: s.estado, prueba: s.prueba });
    return { activo: s.vigente, hasta: s.hasta, plan: s.plan };
  } catch (e) {
    if (e instanceof HttpsError) throw e;
    logger.error('Error al verificar', e.response?.data ?? e.message);
    throw new HttpsError('unavailable', 'No se pudo comprobar la compra con Google Play. Inténtalo de nuevo.');
  }
});

export const avisoPlay = onMessagePublished('play-avisos', async (evento) => {
  const aviso = evento.data.message.json;
  if (aviso?.testNotification) return logger.info('Aviso de prueba de Google Play recibido.');
  const token = aviso?.subscriptionNotification?.purchaseToken;
  if (!token || aviso.packageName !== PAQUETE) return;
  const compra = await refCompra(token).get();
  // Si aún no está anotada, la app la anotará al verificarla.
  if (!compra.exists) return logger.info('Aviso de una compra aún no anotada', { tipo: aviso.subscriptionNotification.notificationType });
  const { uid, correo } = compra.data();
  const s = await aplicar(token, uid, correo);
  logger.info('Aviso aplicado', { correo, tipo: aviso.subscriptionNotification.notificationType, estado: s.estado });
});

// ---- Seguimiento de partidos, marca automática y avisos ----

async function espn(url) {
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(10_000) });
    return r.ok ? await r.json() : null;
  } catch {
    return null;
  }
}

/** Córners, remates y tarjetas de cada equipo (fútbol), del resumen del partido en ESPN. */
async function estadisticas(ruta, vivo) {
  if (!vivo.id || !vivo.idLocal || !ruta.startsWith('soccer/')) return {};
  const j = await espn(`https://site.api.espn.com/apis/site/v2/sports/${ruta}/summary?event=${vivo.id}`);
  return leerConteos(j, vivo.idLocal);
}

/** Quiénes tienen los avisos activos, con su Premium al día. */
async function personas() {
  const docs = (await db.collection('avisos').get()).docs;
  if (!docs.length) return [];
  const correoDe = (d) => String(d.get('correo') ?? '').toLowerCase();
  const correos = [...new Set(docs.map(correoDe).filter(Boolean))];
  const prem = correos.length ? await db.getAll(...correos.map((c) => db.doc(`premium/${c}`))) : [];
  // Durante la promo, todos cuentan como Premium.
  const promo = (await db.doc('config/promo').get()).data();
  const enPromo = promo?.activo === true && promo.inicio.toMillis() <= Date.now() && Date.now() < promo.fin.toMillis();
  const activos = new Set(prem.filter((d) => d.exists && d.get('hasta')?.toMillis?.() > Date.now()).map((d) => d.id));
  return docs
    .map((d) => ({
      ref: d.ref,
      token: d.get('token'),
      tipos: { picks: true, inicio: true, gol: true, resultado: true, ...(d.get('tipos') ?? {}) },
      extra: d.get('extra'),
      premium: enPromo || activos.has(correoDe(d)),
    }))
    .filter((x) => typeof x.token === 'string' && x.token.length > 0);
}

/** Manda los avisos. Si un teléfono ya no existe (desinstaló la app), se borra su dirección. */
async function enviar(mensajes) {
  for (let i = 0; i < mensajes.length; i += 500) {
    const lote = mensajes.slice(i, i + 500);
    const r = await getMessaging().sendEach(
      lote.map((m) => ({
        token: m.persona.token,
        notification: { title: m.titulo, body: m.cuerpo },
        android: { priority: 'high', notification: { channelId: 'avisos', tag: m.etiqueta, color: '#C6F24E' } },
      })),
    );
    r.responses.forEach((x, k) => {
      const codigo = x.error?.code ?? '';
      if (!x.success && /registration-token-not-registered|invalid-registration-token/.test(codigo)) lote[k].persona.ref.delete().catch(() => {});
    });
    logger.info(`Avisos enviados: ${r.successCount} de ${lote.length}.`);
  }
}

/**
 * Marca el pick igual que Iván en Opciones de desarrollador (y su copia del pick extra).
 * Con "k", marca solo ese pick de una combinada. Devuelve el pick antes y después, o false si no se marcó.
 */
async function marcarEnFirestore(dia, id, marca, k = null) {
  const refPub = db.doc(`picks_publicos/${dia}`);
  const refPrem = db.doc(`picks_premium/${dia}`);
  const refExtra = db.doc(`picks_extra/${dia}`);
  return db.runTransaction(async (tx) => {
    const [pub, prem, ext] = await tx.getAll(refPub, refPrem, refExtra);
    if (!pub.exists) return false;
    const antes = { gratis: pub.get('gratis') ?? [], resultados: pub.get('resultados') ?? [], premium: prem.exists ? prem.get('premium') ?? [] : [] };
    const actual = [...antes.gratis, ...antes.premium].find((p) => p.id === id);
    if (!actual) return false;
    // Si Iván ya lo marcó (o lo cambió) a mano, manda lo suyo.
    const estado = k === null ? actual.estado : actual.combinada?.selecciones?.[k]?.estado ?? 'pendiente';
    if (estado !== (marca.soloMarcador ? marca.estado : marca.antes ?? 'pendiente')) return false;
    const puesta = { estado: marca.estado, marcador: marca.marcador, conteo: marca.conteo };
    const despues = k === null ? marcar(antes, id, puesta) : marcarSeleccion(antes, id, k, puesta);
    tx.update(refPub, { gratis: despues.gratis, resultados: despues.resultados });
    if (prem.exists) tx.update(refPrem, { premium: despues.premium });
    if (ext.exists && ext.get('pick')?.id === id) tx.update(refExtra, { pick: despues.premium.find((p) => p.id === id) });
    return { antes: actual, despues: [...despues.gratis, ...despues.premium].find((p) => p.id === id) };
  });
}

/** "Ya salieron los picks de hoy": una vez por día, en cuanto están publicados (de 00:00 a 12:00). */
async function avisarPicksDelDia(hoy, d, ahora) {
  if (!d || new Date(ahora - 5 * 3600_000).getUTCHours() >= 12) return;
  const ref = db.doc(`avisos_dia/${hoy}`);
  const toca = await db.runTransaction(async (tx) => {
    if ((await tx.get(ref)).exists) return false;
    tx.set(ref, { enviado: Timestamp.now() });
    return true;
  });
  if (!toca) return;
  const gratis = d.gratis.filter((p) => !p.ocultoEnHistorial);
  const mensajes = [];
  for (const persona of await personas()) {
    if (!persona.tipos.picks) continue;
    const t = textoPicksDelDia(gratis, d.premium, persona.premium);
    if (t) mensajes.push({ persona, ...t, etiqueta: `picks-${hoy}` });
  }
  await enviar(mensajes);
}

/** Saludo a todos los que tienen avisos activos. Se anota antes de enviar: nunca sale dos veces. */
export const saludar = onSchedule({ schedule: '30 23 31 12 *', timeZone: 'America/Guayaquil', maxInstances: 1, cpu: 'gcf_gen1', retryCount: 0, memory: '256MiB' }, async () => {
  const t = saludoAnoNuevo(Date.now());
  if (!t) return;
  const gente = await personas();
  const ref = db.doc('avisos_dia/saludo-2027');
  const toca = await db.runTransaction(async (tx) => {
    if ((await tx.get(ref)).exists) return false;
    tx.set(ref, { enviado: Timestamp.now() });
    return true;
  });
  if (toca) await enviar(gente.map((persona) => ({ persona, ...t, etiqueta: 'saludo-2027' })));
});

export const seguirPartidos = onSchedule(
  // Procesador pequeño: pasa casi todo el tiempo esperando, y así no sale de lo gratuito.
  { schedule: 'every 1 minutes', timeZone: 'America/Guayaquil', timeoutSeconds: 110, maxInstances: 1, concurrency: 1, cpu: 'gcf_gen1', retryCount: 0, memory: '256MiB' },
  async () => {
    // Los picks se leen una vez por minuto. Después, mientras haya partidos en juego, solo se le pregunta a ESPN.
    const inicio = Date.now();
    const seguir = await cargarSeguimiento();
    if (!seguir.length) return;
    await revisar(seguir);
    for (let turno = 1; turno <= 10; turno++) {
      const enJuego = seguir.filter((x) => x.fase === 'jugando' && !x.listo);
      if (!enJuego.length) return;
      // Turnos de 5 segundos: la NHL, la NBA y la NFL en todos; el fútbol, uno de cada cuatro.
      const toca = enJuego.filter((x) => x.p.deporte !== 'futbol' || turno % 4 === 0);
      if (!toca.length) continue;
      const falta = inicio + turno * 5_000 - Date.now();
      if (falta < -4_000) continue; // se atrasó: se salta este turno
      if (falta > 0) await new Promise((r) => setTimeout(r, falta));
      await revisar(toca);
    }
  },
);

/** Los picks con partido cerca o en juego, con lo guardado de la última revisión. */
async function cargarSeguimiento() {
  const ahora = Date.now();
  const hoy = diaEcuador(ahora);
  const lista = [];
  const dias = {};
  for (const dia of [diaEcuador(ahora - 86_400_000), hoy]) {
    const [pub, prem] = await Promise.all([db.doc(`picks_publicos/${dia}`).get(), db.doc(`picks_premium/${dia}`).get()]);
    if (!pub.exists || pub.get('publicar_desde').toMillis() > ahora) continue;
    const gratis = pub.get('gratis') ?? [];
    const premium = prem.exists ? prem.get('premium') ?? [] : [];
    dias[dia] = { gratis, premium };
    // Una combinada se sigue por partes: cada uno de sus picks, como si fuera suelto.
    const poner = (p, resto) => {
      if (!p.combinada) lista.push({ p, dia, ...resto });
      else p.combinada.selecciones.forEach((_, k) => lista.push({ p: pickDeSeleccion(p, k), dia, ...resto, de: { id: p.id, k, fallada: p.estado === 'fallado' } }));
    };
    for (const p of gratis) poner(p, { tipo: 'gratis', esExtra: false });
    premium.forEach((p, i) => poner(p, { tipo: 'premium', esExtra: i === 1 }));
  }

  await avisarPicksDelDia(hoy, dias[hoy], ahora);

  const seguir = lista.filter((x) => !x.p.ocultoEnHistorial && enVentana(x.p, ahora) && rutaEspn(x.p));
  if (!seguir.length) return [];
  const segs = await db.getAll(...seguir.map((x) => db.doc(`seguimiento/${x.p.id}`)));
  seguir.forEach((x, k) => {
    const { actualizado, ...seg } = segs[k].exists ? segs[k].data() : {};
    Object.assign(x, { seg, ref: segs[k].ref });
  });
  return seguir.filter((x) => x.p.estado === 'pendiente' || (x.seg.adelantado && !x.seg.cerrado));
}

/** Una revisión de esos picks: marca, guarda y avisa lo que cambió. Deja en cada uno su "fase" y si ya está "listo". */
async function revisar(seguir) {
  const pedidos = new Map();
  const pedir = (url) => {
    if (!pedidos.has(url)) pedidos.set(url, espn(url));
    return pedidos.get(url);
  };
  const porAvisar = [];
  for (const x of seguir) {
    const ruta = rutaEspn(x.p);
    // Ya se sabe qué partido es: se pide solo ese.
    const j = x.idEspn ? await pedir(urlEvento(ruta, x.idEspn)) : await pedir(`https://site.api.espn.com/apis/site/v2/sports/${ruta}/scoreboard?dates=${fechaEspn(x.p)}`);
    const vivo = j ? leerEvento(x.p, x.idEspn ? [j] : j.events ?? []) : null;
    if (!vivo) continue;
    x.idEspn = vivo.id;
    x.fase = vivo.fase;
    if (necesitaEstadisticas(x.p) && vivo.fase !== 'antes') Object.assign(vivo, await estadisticas(ruta, vivo));
    const r = paso(x.p, vivo, x.seg);
    let avisos = r.avisos;
    if (r.marca) {
      const hecho = await marcarEnFirestore(x.dia, x.de?.id ?? x.p.id, r.marca, x.de?.k ?? null).catch((err) => {
        logger.error(`No se pudo marcar ${x.p.id}`, err);
        return false;
      });
      if (hecho) {
        logger.info(`Marcado solo: ${x.p.id} → ${r.marca.estado} (${vivo.marcador.local}-${vivo.marcador.visita})${r.marca.soloMarcador ? ', marcador final' : ''}.`);
        x.p = { ...x.p, estado: r.marca.estado };
        if (x.de) x.combinada = hecho;
      } else {
        // Lo marcó Iván a mano, o falló: se vuelve a leer en el próximo minuto.
        avisos = avisos.filter((a) => a.tipo !== 'resultado');
        x.listo = true;
      }
      if (r.seg.cerrado) x.listo = true;
    }
    // Solo se escribe si algo cambió (el reloj del partido no se guarda).
    const cambio = JSON.stringify(ordenado(r.seg)) !== JSON.stringify(ordenado(x.seg));
    x.seg = r.seg;
    if (cambio) await x.ref.set({ ...r.seg, actualizado: Timestamp.now() });
    // Con la combinada ya fallada, sus otros partidos se siguen marcando, pero sin avisos.
    if (!x.de?.fallada) for (const a of avisos) porAvisar.push({ a, x, vivo });
  }
  if (!porAvisar.length) return;
  const gente = await personas();
  const mensajes = [];
  for (const { a, x, vivo } of porAvisar) {
    const t = x.de && a.tipo === 'resultado' && a.estado !== 'pendiente' ? textoDeCombinada(x.p, vivo, x.combinada.antes, x.combinada.despues) : textoDelAviso(a, x.p, vivo);
    if (!t) continue;
    for (const persona of gente) {
      if (persona.tipos[a.tipo] && loVe({ tipo: x.tipo, dia: x.dia, esExtra: x.esExtra }, persona)) mensajes.push({ persona, ...t, etiqueta: `${x.p.id}-${a.tipo}` });
    }
  }
  await enviar(mensajes);
}

/** El mismo objeto con las claves en orden, para comparar. */
const ordenado = (o) => (o && typeof o === 'object' ? Object.fromEntries(Object.keys(o).sort().filter((k) => o[k] !== undefined).map((k) => [k, ordenado(o[k])])) : o);
