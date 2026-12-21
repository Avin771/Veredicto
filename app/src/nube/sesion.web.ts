// Web: cuenta con Firebase (Google o enlace al correo) y picks desde Firestore.
// La configuración de Firebase es pública por diseño: lo que protege los Premium son las reglas.
import { getApps, initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider, browserLocalPersistence, deleteUser, getRedirectResult, initializeAuth, isSignInWithEmailLink,
  onAuthStateChanged, browserPopupRedirectResolver, sendSignInLinkToEmail, signInWithEmailLink, signInWithPopup,
  signInWithRedirect, signOut, type Auth,
} from 'firebase/auth';
import { Timestamp, collection, deleteDoc, doc, getDoc, getDocs, getFirestore, query, runTransaction, setDoc, where, type Firestore } from 'firebase/firestore';
import type { EntradaPremium } from '../logica/premium';
import { HISTORIAL_DESDE, inicioDelDia, juntar, marcar, publicoDeFirebase, type DocPublico, type Marca, type PicksDelDia } from '../logica/nube.ts';
import type { Pick } from '../logica/picks';
import type { DescargaNube, EnlaceCorreo, EstadoPremium, Usuario } from './tipos';

export const nubeDisponible = true;
export const enlaceCorreoDisponible = true;

const CLAVE_CORREO_ENLACE = 'veredicto:correo-enlace';

// El inicio de sesión usa el mismo dominio de la página (así funciona en iPhone), pero solo en los
// dominios que Google ya autorizó. Al autorizar uno nuevo en Google Cloud, se agrega aquí.
const DOMINIOS_AUTORIZADOS = ['veredicto.web.app', 'veredicto-ac70c.web.app', 'veredicto-ac70c.firebaseapp.com'];
const enHosting = typeof location !== 'undefined' && DOMINIOS_AUTORIZADOS.includes(location.hostname);
const configuracion = {
  apiKey: 'AIzaSyBlY6xlWEtVdjT_KBSgZ2yPrRTrKsjHjBs',
  authDomain: enHosting ? location.host : 'veredicto-ac70c.firebaseapp.com',
  projectId: 'veredicto-ac70c',
  storageBucket: 'veredicto-ac70c.firebasestorage.app',
  messagingSenderId: '562300331434',
  appId: '1:562300331434:web:6708f5242c3e189e0337d3',
};

let auth: Auth;
let db: Firestore;
function iniciar() {
  if (!auth) {
    const app = getApps()[0] ?? initializeApp(configuracion);
    auth = initializeAuth(app, { persistence: browserLocalPersistence, popupRedirectResolver: browserPopupRedirectResolver });
    auth.languageCode = 'es';
    db = getFirestore(app);
  }
  return { auth, db };
}

const aUsuario = (u: { email: string | null; emailVerified: boolean } | null): Usuario | null =>
  u?.email ? { correo: u.email.toLowerCase(), verificado: u.emailVerified } : null;

export function escucharSesion(alCambiar: (u: Usuario | null) => void): () => void {
  const { auth } = iniciar();
  // Si volvió de entrar con Google por redirección, esto termina el proceso.
  getRedirectResult(auth).catch(() => {});
  return onAuthStateChanged(auth, (u) => alCambiar(aUsuario(u)));
}

/** ¿Está abierta como app instalada en el inicio del iPhone? Ahí las ventanas emergentes fallan. */
const instaladaEnIphone = () => typeof navigator !== 'undefined' && (navigator as { standalone?: boolean }).standalone === true;

export async function entrarConGoogle(): Promise<void> {
  const { auth } = iniciar();
  const proveedor = new GoogleAuthProvider();
  proveedor.setCustomParameters({ prompt: 'select_account' });
  if (instaladaEnIphone()) return signInWithRedirect(auth, proveedor);
  try {
    await signInWithPopup(auth, proveedor);
  } catch (e) {
    const codigo = (e as { code?: string }).code;
    if (codigo === 'auth/popup-blocked' || codigo === 'auth/operation-not-supported-in-this-environment') {
      await signInWithRedirect(auth, proveedor);
      return;
    }
    if (codigo === 'auth/popup-closed-by-user' || codigo === 'auth/cancelled-popup-request') return;
    throw e;
  }
}

export async function enviarEnlace(correo: string): Promise<void> {
  const { auth } = iniciar();
  const limpio = correo.trim().toLowerCase();
  await sendSignInLinkToEmail(auth, limpio, { url: `${location.origin}/?entrar=correo`, handleCodeInApp: true });
  localStorage.setItem(CLAVE_CORREO_ENLACE, limpio);
}

/**
 * Termina de entrar con el enlace del correo: el de esta página o uno pegado.
 * En iPhone el enlace se abre en Safari, que guarda la sesión aparte del ícono del inicio;
 * por eso desde el ícono se puede pegar el enlace copiado del correo.
 */
export async function completarEnlace(correo?: string, enlace?: string): Promise<EnlaceCorreo> {
  const { auth } = iniciar();
  const url = (enlace ?? location.href).trim();
  if (!isSignInWithEmailLink(auth, url)) {
    if (enlace) throw Object.assign(new Error('enlace'), { code: 'auth/invalid-action-code' });
    return null;
  }
  const guardado = correo?.trim().toLowerCase() || localStorage.getItem(CLAVE_CORREO_ENLACE);
  if (!guardado) return 'pide-correo';
  await signInWithEmailLink(auth, guardado, url);
  localStorage.removeItem(CLAVE_CORREO_ENLACE);
  if (!enlace) history.replaceState(null, '', '/');
  return 'listo';
}

/** ¿Es un iPhone o iPad? */
export function esIphone(): boolean {
  return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

/** ¿Está abierta desde el ícono del inicio (instalada)? */
export function instalada(): boolean {
  return (navigator as { standalone?: boolean }).standalone === true || window.matchMedia?.('(display-mode: standalone)').matches === true;
}

export async function cerrarSesion(): Promise<void> {
  await signOut(iniciar().auth);
}

/**
 * Borra la cuenta: primero su registro de Premium en Firestore y luego el usuario de Firebase Auth.
 * Firebase solo deja borrar un usuario que entró hace poco; si no, se avisa antes de tocar nada.
 */
export async function eliminarCuenta(): Promise<void> {
  const { auth, db } = iniciar();
  const u = auth.currentUser;
  if (!u) return;
  const entro = Date.parse(u.metadata.lastSignInTime ?? '');
  if (!(Date.now() - entro < 4 * 60_000)) throw { code: 'auth/requires-recent-login' };
  if (u.email && u.emailVerified) await deleteDoc(doc(db, 'premium', u.email.toLowerCase()));
  await deleteUser(u);
}

export async function leerPremium(u: Usuario | null): Promise<EstadoPremium> {
  if (!u || !u.verificado) return { activo: false, hasta: null };
  try {
    const d = await getDoc(doc(iniciar().db, 'premium', u.correo));
    if (!d.exists()) return { activo: false, hasta: null };
    const hasta = (d.data().hasta as Timestamp | undefined)?.toMillis() ?? null;
    return { activo: hasta !== null && hasta > Date.now(), hasta };
  } catch {
    return { activo: false, hasta: null };
  }
}

/** Todos los días públicos hasta hoy. Si la consulta falla (por ejemplo, el reloj del teléfono adelantado), lee día por día. */
async function leerPublicos(hoy: string): Promise<Record<string, Partial<DocPublico>>> {
  const { db } = iniciar();
  const salida: Record<string, Partial<DocPublico>> = {};
  try {
    const consulta = query(collection(db, 'picks_publicos'), where('publicar_desde', '<=', Timestamp.fromMillis(inicioDelDia(hoy))));
    for (const d of (await getDocs(consulta)).docs) salida[d.id] = publicoDeFirebase(d.data());
    return salida;
  } catch {
    const dias: string[] = [];
    for (let t = inicioDelDia(HISTORIAL_DESDE); t <= inicioDelDia(hoy); t += 864e5) dias.push(new Date(t + 5 * 3600e3).toISOString().slice(0, 10));
    const leidos = await Promise.all(dias.map((dia) => getDoc(doc(db, 'picks_publicos', dia)).catch(() => null)));
    leidos.forEach((d, i) => {
      if (d?.exists()) salida[dias[i]] = publicoDeFirebase(d.data());
    });
    if (Object.keys(salida).length === 0) throw new Error('No se pudieron leer los picks.');
    return salida;
  }
}

export async function descargarNube(hoy: string, premium: boolean): Promise<DescargaNube> {
  const [publicos, premiumHoy] = await Promise.all([
    leerPublicos(hoy),
    premium
      ? getDoc(doc(iniciar().db, 'picks_premium', hoy))
          .then((d) => (d.exists() && Array.isArray(d.data().premium) ? (d.data().premium as Pick[]) : []))
          .catch(() => [] as Pick[])
      : Promise.resolve(null),
  ]);
  const archivo = juntar(publicos, premiumHoy, hoy);
  archivo.premiumDesbloqueado = premium;
  return { archivo, publicosTexto: JSON.stringify(publicos) };
}

// ---- Marcar resultados (solo administradores; las reglas de Firebase lo exigen) ----

export async function esAdministrador(u: Usuario | null): Promise<boolean> {
  if (!u || !u.verificado) return false;
  try {
    return (await getDoc(doc(iniciar().db, 'admins', u.correo))).exists();
  } catch {
    return false;
  }
}

const lista = (v: unknown) => (Array.isArray(v) ? (v as Pick[]) : []);

/** Los picks de esos días, para marcarlos. Un día sin picks no aparece. */
export async function picksParaMarcar(dias: string[]): Promise<{ dia: string; picks: Pick[] }[]> {
  const { db } = iniciar();
  const salida = await Promise.all(
    dias.map(async (dia) => {
      const [pub, prem] = await Promise.all([getDoc(doc(db, 'picks_publicos', dia)), getDoc(doc(db, 'picks_premium', dia))]);
      const picks = [...lista(prem.data()?.premium), ...lista(pub.data()?.gratis)];
      return { dia, picks };
    }),
  );
  return salida.filter((d) => d.picks.length > 0);
}

/** Guarda una marca: cambia el día completo de una vez (público y Premium juntos). */
export async function guardarMarca(dia: string, id: string, m: Marca): Promise<void> {
  const { db } = iniciar();
  const refPub = doc(db, 'picks_publicos', dia);
  const refPrem = doc(db, 'picks_premium', dia);
  await runTransaction(db, async (tx) => {
    const [pub, prem] = [await tx.get(refPub), await tx.get(refPrem)];
    if (!pub.exists()) throw new Error(`No hay picks del ${dia}.`);
    const antes: PicksDelDia = { gratis: lista(pub.data().gratis), resultados: lista(pub.data().resultados), premium: lista(prem.data()?.premium) };
    const despues = marcar(antes, id, m);
    tx.update(refPub, { gratis: despues.gratis, resultados: despues.resultados });
    if (prem.exists()) tx.update(refPrem, { premium: despues.premium });
  });
}

// ---- Lista de Premium (solo administradores) ----

export async function listarPremium(): Promise<EntradaPremium[]> {
  const todos = await getDocs(collection(iniciar().db, 'premium'));
  return todos.docs
    .map((d) => {
      const v = d.data();
      return { correo: d.id, hasta: (v.hasta as Timestamp).toMillis(), tipo: String(v.tipo ?? 'privado'), nota: typeof v.nota === 'string' ? v.nota : undefined };
    })
    .sort((a, b) => a.hasta - b.hasta);
}

export async function guardarPremium(p: EntradaPremium): Promise<void> {
  await setDoc(doc(iniciar().db, 'premium', p.correo), {
    hasta: Timestamp.fromMillis(p.hasta),
    tipo: p.tipo,
    ...(p.nota?.trim() ? { nota: p.nota.trim().slice(0, 80) } : {}),
  });
}

export async function quitarPremium(correo: string): Promise<void> {
  await deleteDoc(doc(iniciar().db, 'premium', correo));
}

/** Vuelve a armar lo guardado en el teléfono (solo la parte pública). */
export function armarGuardado(texto: string): ReturnType<typeof juntar> | null {
  try {
    const a = juntar(JSON.parse(texto), null);
    a.premiumDesbloqueado = false;
    return a;
  } catch {
    return null;
  }
}
