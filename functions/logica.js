// Lo que el servidor decide sobre una suscripción de Google Play, sin hablar con nadie (para poder probarlo).

export const PAQUETE = 'com.avinova.veredicto';
export const PRODUCTO = 'veredicto_premium';

/** mensual, trimestral o anual según el plan base de Play. */
export function planDe(basePlanId) {
  return ['mensual', 'trimestral', 'anual'].includes(basePlanId) ? basePlanId : null;
}

// Estados de Play en los que la persona puede usar lo que pagó hasta la fecha de vencimiento.
// CANCELED: canceló la renovación, pero sigue pagado hasta el final del periodo.
const CON_ACCESO = ['SUBSCRIPTION_STATE_ACTIVE', 'SUBSCRIPTION_STATE_IN_GRACE_PERIOD', 'SUBSCRIPTION_STATE_CANCELED'];

/**
 * Lee la respuesta de purchases.subscriptionsv2.get.
 * Devuelve null si no es una compra de Veredicto Premium.
 */
export function leerSuscripcion(r, ahora = Date.now()) {
  const items = (r?.lineItems ?? []).filter((i) => i.productId === PRODUCTO);
  if (!items.length) return null;
  const item = items.reduce((a, b) => (Date.parse(b.expiryTime ?? 0) > Date.parse(a.expiryTime ?? 0) ? b : a));
  const hasta = Date.parse(item.expiryTime ?? '') || 0;
  return {
    hasta,
    plan: planDe(item.offerDetails?.basePlanId),
    estado: r.subscriptionState ?? 'SUBSCRIPTION_STATE_UNSPECIFIED',
    vigente: CON_ACCESO.includes(r.subscriptionState) && hasta > ahora,
    cuenta: r.externalAccountIdentifiers?.obfuscatedExternalAccountId ?? null,
    porReconocer: r.acknowledgementState === 'ACKNOWLEDGEMENT_STATE_PENDING',
    prueba: Boolean(r.testPurchase),
  };
}

/**
 * Cómo queda el registro premium/{correo} después de leer la compra.
 * Si ya tenía un Premium de la lista que dura más (fundador, permanente, privado), se respeta.
 */
export function nuevoPremium(actual, s) {
  if (actual && actual.tipo !== 'play' && actual.hasta > s.hasta) return null; // no se toca
  return { hasta: s.hasta, tipo: 'play', ...(s.plan ? { plan: s.plan } : {}) };
}
