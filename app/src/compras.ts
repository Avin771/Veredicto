// Android: suscripción Premium con Google Play Billing.
// La app nunca activa el Premium sola: manda la compra al servidor (función verificarCompra),
// que la comprueba con Google Play y escribe premium/{correo}. Después se termina la transacción.
import {
  deepLinkToSubscriptions, fetchProducts, finishTransaction, getAvailablePurchases, initConnection, isUserCancelledError,
  purchaseErrorListener, purchaseUpdatedListener, requestPurchase, type ProductSubscriptionAndroid, type Purchase,
} from 'expo-iap';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { iniciar } from './nube/firebase';

export const comprasDisponibles = true;

const PRODUCTO = 'veredicto_premium';
const PAQUETE = 'com.avinova.veredicto';
export type IdPlan = 'mensual' | 'trimestral' | 'anual';
export const ORDEN_PLANES: IdPlan[] = ['mensual', 'trimestral', 'anual'];

export interface PlanCompra {
  id: IdPlan;
  /** Precio que da Google Play, en la moneda de la persona. */
  precio: string;
  oferta: string;
}

export type Resultado = { tipo: 'listo' } | { tipo: 'pendiente' } | { tipo: 'cancelado' } | { tipo: 'error'; mensaje: string };

let conexion: Promise<unknown> | null = null;
function conectar() {
  if (!conexion) conexion = initConnection().catch((e) => {
    conexion = null;
    throw e;
  });
  return conexion;
}

/** Los 3 planes con su precio real de Google Play. */
export async function leerPlanes(): Promise<PlanCompra[]> {
  await conectar();
  const r = (await fetchProducts({ skus: [PRODUCTO], type: 'subs' })) as ProductSubscriptionAndroid[] | null;
  const producto = r?.find((p) => p.id === PRODUCTO);
  const planes: PlanCompra[] = [];
  for (const id of ORDEN_PLANES) {
    // La oferta base del plan (sin promociones), con su token para comprar.
    const ofertas = (producto?.subscriptionOffers ?? []).filter((o) => o.basePlanIdAndroid === id && o.offerTokenAndroid);
    const o = ofertas.find((x) => x.id === id) ?? ofertas[0];
    if (o) planes.push({ id, precio: o.displayPrice, oferta: o.offerTokenAndroid! });
  }
  return planes;
}

/** Manda la compra al servidor. Devuelve si quedó activa. */
async function verificar(token: string): Promise<boolean> {
  const f = httpsCallable<{ token: string }, { activo: boolean }>(getFunctions(iniciar().app, 'us-central1'), 'verificarCompra');
  const r = await f({ token });
  return r.data.activo;
}

/** Los errores del servidor ya traen su mensaje en español; los de red o internos, uno general. */
const mensajeServidor = (e: unknown) => {
  const { code = '', message = '' } = (e ?? {}) as { code?: string; message?: string };
  const conTexto = ['functions/permission-denied', 'functions/invalid-argument', 'functions/unauthenticated', 'functions/unavailable'];
  return conTexto.includes(code) && message ? message : 'No se pudo comprobar la compra. Toca "Restaurar compra" en unos minutos.';
};

let esperando: ((r: Resultado) => void) | null = null;
let alActivarse: (() => Promise<void>) | null = null;
let escuchando = false;

/** Termina una compra: la verifica en el servidor y la cierra en Google Play. */
async function procesar(p: Purchase): Promise<Resultado> {
  if (p.productId !== PRODUCTO || !p.purchaseToken) return { tipo: 'cancelado' };
  if (p.purchaseState === 'pending') return { tipo: 'pendiente' };
  try {
    const activo = await verificar(p.purchaseToken);
    await finishTransaction({ purchase: p, isConsumable: false }).catch(() => {}); // el servidor ya la reconoció
    await alActivarse?.();
    return activo ? { tipo: 'listo' } : { tipo: 'error', mensaje: 'Google Play todavía no confirma el pago.' };
  } catch (e) {
    return { tipo: 'error', mensaje: mensajeServidor(e) };
  }
}

/** Se llama una vez al abrir la app: escucha las compras (también las que se completan más tarde). */
export function prepararCompras(recargarPremium: () => Promise<void>) {
  alActivarse = recargarPremium;
  if (escuchando) return;
  escuchando = true;
  purchaseUpdatedListener(async (p) => {
    const r = await procesar(p);
    esperando?.(r);
    esperando = null;
  });
  purchaseErrorListener((e) => {
    esperando?.(isUserCancelledError(e) ? { tipo: 'cancelado' } : { tipo: 'error', mensaje: 'Google Play no pudo completar la compra.' });
    esperando = null;
  });
}

/** Abre el pago de Google Play para el plan elegido. */
export async function comprar(plan: PlanCompra): Promise<Resultado> {
  const uid = iniciar().auth.currentUser?.uid;
  if (!uid) return { tipo: 'error', mensaje: 'Entra con tu cuenta para suscribirte.' };
  try {
    await conectar();
  } catch {
    return { tipo: 'error', mensaje: 'No se pudo conectar con Google Play.' };
  }
  return new Promise<Resultado>((listo) => {
    esperando = listo;
    requestPurchase({
      request: { google: { skus: [PRODUCTO], subscriptionOffers: [{ sku: PRODUCTO, offerToken: plan.oferta }], obfuscatedAccountId: uid } },
      type: 'subs',
    }).catch((e) => {
      esperando = null;
      listo(isUserCancelledError(e) ? { tipo: 'cancelado' } : { tipo: 'error', mensaje: 'Google Play no pudo abrir el pago.' });
    });
  });
}

/** Revisa las compras de esta cuenta de Google Play y las vuelve a verificar. Devuelve si alguna quedó activa. */
export async function restaurar(): Promise<boolean> {
  if (!iniciar().auth.currentUser) return false;
  await conectar();
  const compras = (await getAvailablePurchases()).filter((p) => p.productId === PRODUCTO && p.purchaseToken);
  let alguna = false;
  for (const p of compras) {
    const r = await procesar(p);
    if (r.tipo === 'listo') alguna = true;
    else if (r.tipo === 'error') throw new Error(r.mensaje);
  }
  return alguna;
}

/** Abre la suscripción en Google Play (cambiar de plan o cancelar). */
export function administrar() {
  return deepLinkToSubscriptions({ skuAndroid: PRODUCTO, packageNameAndroid: PAQUETE }).catch(() => {});
}
