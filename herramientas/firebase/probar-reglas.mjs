// Prueba las reglas de seguridad contra el Firebase real, como lo haría un usuario cualquiera.
//   node herramientas/firebase/probar-reglas.mjs
// Crea por un momento una cuenta de prueba (prueba-reglas@veredicto.test) y unos documentos de prueba,
// y los borra al terminar. No toca los picks ni la lista de Premium reales.
import { getAuth } from 'firebase-admin/auth';
import { baseDeDatos, PROYECTO } from './comun.mjs';

const CLAVE_WEB = 'AIzaSyBlY6xlWEtVdjT_KBSgZ2yPrRTrKsjHjBs';
const API = `https://firestore.googleapis.com/v1/projects/${PROYECTO}/databases/(default)/documents`;
const CORREO = 'prueba-reglas@veredicto.test';
const UID = 'prueba-reglas';
const PASADO = '1999-01-01', FUTURO = '2099-01-01';

const db = baseDeDatos();
const auth = getAuth();
const doc = (ruta) => db.doc(ruta);

/** Lee como lo haría la web: sin sesión o con la sesión de la cuenta de prueba. */
async function leer(ruta, token) {
  const r = await fetch(`${API}/${ruta}?key=${CLAVE_WEB}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  return r.status;
}
async function listar(coleccion, token, filtro) {
  const cuerpo = { structuredQuery: { from: [{ collectionId: coleccion }], ...(filtro ? { where: filtro } : {}), limit: 5 } };
  const r = await fetch(`${API}:runQuery?key=${CLAVE_WEB}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(cuerpo),
  });
  return r.status;
}
/** Cambia un campo como lo haría la web (lista vacía), o crea el documento si no existe. */
async function cambiar(ruta, token, campo) {
  const r = await fetch(`${API}/${ruta}?key=${CLAVE_WEB}&updateMask.fieldPaths=${campo}&currentDocument.exists=true`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify({ fields: { [campo]: campo === 'publicar_desde' ? { timestampValue: '2000-01-01T00:00:00Z' } : { arrayValue: {} } } }),
  });
  return r.status === 404 ? 403 : r.status;
}
/** Activa Premium a un correo como lo haría la web del administrador. */
async function activar(correo, token, extra = {}) {
  const fields = { hasta: { timestampValue: '2030-01-01T00:00:00Z' }, tipo: { stringValue: 'privado' }, ...extra };
  const r = await fetch(`${API}/premium/${correo}?key=${CLAVE_WEB}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify({ fields }),
  });
  return r.status;
}
/** Guarda la dirección de avisos como lo haría la app. */
async function guardarAviso(uid, token, cambios = {}) {
  const fields = {
    token: { stringValue: 'token-de-prueba' },
    correo: { stringValue: CORREO },
    tipos: { mapValue: { fields: { picks: { booleanValue: true }, inicio: { booleanValue: true }, gol: { booleanValue: false }, resultado: { booleanValue: true } } } },
    actualizado: { timestampValue: new Date().toISOString() },
    ...cambios,
  };
  const r = await fetch(`${API}/avisos/${uid}?key=${CLAVE_WEB}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify({ fields }),
  });
  return r.status;
}
async function borrar(ruta, token) {
  const r = await fetch(`${API}/${ruta}?key=${CLAVE_WEB}`, { method: 'DELETE', headers: token ? { Authorization: `Bearer ${token}` } : {} });
  return r.status;
}
const OTRO = 'cliente-prueba@veredicto.test';
const hastaAhora = { fieldFilter: { field: { fieldPath: 'publicar_desde' }, op: 'LESS_THAN_OR_EQUAL', value: { timestampValue: new Date().toISOString() } } };

async function tokenDePrueba() {
  const t = await auth.createCustomToken(UID);
  const r = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=${CLAVE_WEB}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: t, returnSecureToken: true }),
  });
  const j = await r.json();
  if (!j.idToken) throw new Error('No se pudo entrar con la cuenta de prueba: ' + JSON.stringify(j.error ?? j));
  return j.idToken;
}

let fallas = 0;
function revisar(nombre, estado, esperado) {
  const bien = esperado === 'permitido' ? estado === 200 : estado === 403;
  if (!bien) fallas++;
  console.log(`${bien ? '✓' : '✖'} ${nombre}: ${estado === 200 ? 'permitido' : estado === 403 ? 'bloqueado' : 'respuesta ' + estado}`);
}

const PRUEBAS = [`picks_publicos/prueba-${PASADO}`, `picks_publicos/prueba-${FUTURO}`, `picks_premium/prueba-${PASADO}`, `picks_premium/prueba-${FUTURO}`, `premium/otra-persona@veredicto.test`, `picks_extra/prueba-${PASADO}`, `picks_extra/prueba-${FUTURO}`];
try {
  // Datos de prueba
  await Promise.all([
    doc(PRUEBAS[0]).set({ publicar_desde: new Date(`${PASADO}T00:00:00-05:00`), gratis: [] }),
    doc(PRUEBAS[1]).set({ publicar_desde: new Date(`${FUTURO}T00:00:00-05:00`), gratis: [] }),
    doc(PRUEBAS[2]).set({ publicar_desde: new Date(`${PASADO}T00:00:00-05:00`), premium: [] }),
    doc(PRUEBAS[3]).set({ publicar_desde: new Date(`${FUTURO}T00:00:00-05:00`), premium: [] }),
    doc(PRUEBAS[4]).set({ hasta: new Date('2100-01-01'), tipo: 'privado' }),
    doc(PRUEBAS[5]).set({ publicar_desde: new Date(`${PASADO}T00:00:00-05:00`), pick: null }),
    doc(PRUEBAS[6]).set({ publicar_desde: new Date(`${FUTURO}T00:00:00-05:00`), pick: null }),
  ]);
  await auth.deleteUser(UID).catch(() => {});
  await auth.createUser({ uid: UID, email: CORREO, emailVerified: true });
  const token = await tokenDePrueba();

  console.log('\nSin sesión');
  revisar('gratis de un día ya publicado', await leer(PRUEBAS[0]), 'permitido');
  revisar('lista de días publicados (Historial)', await listar('picks_publicos', null, hastaAhora), 'permitido');
  revisar('gratis de un día futuro (antes de las 00:00)', await leer(PRUEBAS[1]), 'bloqueado');
  revisar('Premium de hoy', await leer(PRUEBAS[2]), 'bloqueado');
  revisar('lista completa de Premium', await listar('premium', null), 'bloqueado');
  revisar('pick extra de un día ya publicado', await leer(PRUEBAS[5]), 'permitido');
  revisar('pick extra de un día futuro (antes de las 00:00)', await leer(PRUEBAS[6]), 'bloqueado');
  revisar('cambiar el pick extra', await cambiar(PRUEBAS[5], token, 'pick'), 'bloqueado');

  revisar('marcar un resultado', await cambiar(PRUEBAS[0], null, 'gratis'), 'bloqueado');

  console.log('\nCon sesión, sin Premium');
  revisar('Premium de hoy', await leer(PRUEBAS[2], token), 'bloqueado');
  revisar('marcar un resultado (sin ser administrador)', await cambiar(PRUEBAS[0], token, 'gratis'), 'bloqueado');
  revisar('activarse Premium a sí mismo', await activar(CORREO, token), 'bloqueado');
  revisar('activar Premium a otro', await activar(OTRO, token), 'bloqueado');

  console.log('\nAvisos (notificaciones)');
  revisar('sin sesión, guardar una dirección de avisos', await guardarAviso(UID, null), 'bloqueado');
  revisar('guardar su dirección de avisos', await guardarAviso(UID, token), 'permitido');
  revisar('anotar el pick extra del día', await guardarAviso(UID, token, { extra: { stringValue: '2026-12-21' } }), 'permitido');
  revisar('leer su dirección de avisos', await leer(`avisos/${UID}`, token), 'permitido');
  revisar('guardar la dirección de otra persona', await guardarAviso('otra-persona', token), 'bloqueado');
  revisar('guardar avisos con el correo de otro', await guardarAviso(UID, token, { correo: { stringValue: OTRO } }), 'bloqueado');
  revisar('guardar avisos con un campo de más', await guardarAviso(UID, token, { premium: { booleanValue: true } }), 'bloqueado');
  await doc('avisos/otra-persona').set({ token: 'x', correo: OTRO });
  revisar('leer la dirección de otra persona', await leer('avisos/otra-persona', token), 'bloqueado');
  revisar('lista de direcciones de avisos', await listar('avisos', token), 'bloqueado');
  revisar('borrar la dirección de otra persona', await borrar('avisos/otra-persona', token), 'bloqueado');
  revisar('borrar su dirección (al cerrar sesión)', await borrar(`avisos/${UID}`, token), 'permitido');

  console.log('\nCon Premium vencido');
  await doc(`premium/${CORREO}`).set({ hasta: new Date(Date.now() - 60_000), tipo: 'privado' });
  revisar('Premium de hoy', await leer(PRUEBAS[2], token), 'bloqueado');

  console.log('\nCon Premium vigente');
  await doc(`premium/${CORREO}`).set({ hasta: new Date(Date.now() + 864e5), tipo: 'privado' });
  revisar('Premium de hoy', await leer(PRUEBAS[2], token), 'permitido');
  revisar('Premium de un día futuro (antes de las 00:00)', await leer(PRUEBAS[3], token), 'bloqueado');
  revisar('su propio documento de Premium', await leer(`premium/${CORREO}`, token), 'permitido');
  revisar('el documento de otra persona', await leer(PRUEBAS[4], token), 'bloqueado');
  revisar('lista completa de Premium', await listar('premium', token), 'bloqueado');
  await doc(PRUEBAS[4]).set({ hasta: new Date(Date.now() + 864e5), tipo: 'privado' });
  revisar('borrar el Premium de otra persona', await borrar(PRUEBAS[4], token), 'bloqueado');
  revisar('borrar su propio Premium (al borrar la cuenta)', await borrar(`premium/${CORREO}`, token), 'permitido');
  await doc(`premium/${CORREO}`).set({ hasta: new Date(Date.now() + 864e5), tipo: 'privado' });

  console.log('\nAdministrador');
  await doc(`admins/${CORREO}`).set({ desde: new Date() });
  revisar('saber que es administrador', await leer(`admins/${CORREO}`, token), 'permitido');
  revisar('marcar un gratis', await cambiar(PRUEBAS[0], token, 'gratis'), 'permitido');
  revisar('marcar un Premium terminado (Historial)', await cambiar(PRUEBAS[0], token, 'resultados'), 'permitido');
  revisar('marcar un Premium', await cambiar(PRUEBAS[2], token, 'premium'), 'permitido');
  revisar('ver los picks de mañana para marcarlos', await leer(PRUEBAS[3], token), 'permitido');
  revisar('cambiar la hora de publicación', await cambiar(PRUEBAS[0], token, 'publicar_desde'), 'bloqueado');
  revisar('crear un día nuevo', await cambiar('picks_publicos/prueba-nuevo', token, 'gratis'), 'bloqueado');
  revisar('lista de administradores', await listar('admins', token), 'bloqueado');
  revisar('lista completa de Premium', await listar('premium', token), 'permitido');
  revisar('activar Premium a un correo', await activar(OTRO, token), 'permitido');
  revisar('ver el Premium de otra persona', await leer(`premium/${OTRO}`, token), 'permitido');
  revisar('activar Premium con un campo de más', await activar(OTRO, token, { pagado: { booleanValue: true } }), 'bloqueado');
  revisar('activar Premium con un tipo inventado', await activar(OTRO, token, { tipo: { stringValue: 'gratis' } }), 'bloqueado');
  revisar('activar Premium a algo que no es correo', await activar('no-es-correo', token), 'bloqueado');
  revisar('activar Premium a un correo con mayúsculas', await activar('Cliente@veredicto.test', token), 'bloqueado');
  revisar('quitar el Premium a alguien', await borrar(`premium/${OTRO}`, token), 'permitido');

  console.log('\nCorreo sin verificar (aunque esté en la lista)');
  await auth.updateUser(UID, { emailVerified: false });
  const sinVerificar = await tokenDePrueba();
  revisar('Premium de hoy', await leer(PRUEBAS[2], sinVerificar), 'bloqueado');
  revisar('marcar un resultado', await cambiar(PRUEBAS[0], sinVerificar, 'gratis'), 'bloqueado');
  revisar('activar Premium a otro', await activar(OTRO, sinVerificar), 'bloqueado');
} finally {
  await Promise.all([...PRUEBAS, `premium/${CORREO}`, `admins/${CORREO}`, 'picks_publicos/prueba-nuevo', `premium/${OTRO}`, `avisos/${UID}`, 'avisos/otra-persona', 'premium/no-es-correo', 'premium/Cliente@veredicto.test'].map((r) => doc(r).delete().catch(() => {})));
  await auth.deleteUser(UID).catch(() => {});
  console.log('\nDatos y cuenta de prueba borrados.');
}
console.log(fallas === 0 ? '✓ Todas las reglas funcionan.' : `✖ ${fallas} prueba(s) fallaron.`);
process.exit(fallas === 0 ? 0 : 1);
