// Web: entrar con Google (ventana o redirección) o con un enlace al correo. Lo demás está en sesion.comun.ts.
import {
  GoogleAuthProvider, getRedirectResult, isSignInWithEmailLink, sendSignInLinkToEmail, signInWithEmailLink, signInWithPopup,
  signInWithRedirect, signOut,
} from 'firebase/auth';
import { iniciar } from './firebase';
import { escucharCambios } from './sesion.comun';
import type { EnlaceCorreo, Usuario } from './tipos';

export * from './sesion.comun';

export const nubeDisponible = true;
export const enlaceCorreoDisponible = true;

const CLAVE_CORREO_ENLACE = 'veredicto:correo-enlace';

export function escucharSesion(alCambiar: (u: Usuario | null) => void): () => void {
  // Si volvió de entrar con Google por redirección, esto termina el proceso.
  getRedirectResult(iniciar().auth).catch(() => {});
  return escucharCambios(alCambiar);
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

