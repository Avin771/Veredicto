// Servidor de compras de Veredicto (Firebase Functions).
// - verificarCompra: la app manda la compra; se comprueba con Google Play y se activa el Premium.
// - avisoPlay: Google avisa renovaciones, cancelaciones y reembolsos; se actualiza el Premium.
// Corre con la cuenta de servicio que Iván autorizó en Play Console.
import { createHash } from 'node:crypto';
import { setGlobalOptions } from 'firebase-functions/v2';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { onMessagePublished } from 'firebase-functions/v2/pubsub';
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
