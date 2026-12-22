// Android: entrar con Google usando el selector de cuentas del teléfono. Lo demás está en sesion.comun.ts.
// El enlace al correo solo existe en la web.
import { GoogleSignin, isErrorWithCode, isSuccessResponse, statusCodes } from '@react-native-google-signin/google-signin';
import { GoogleAuthProvider, signInWithCredential, signOut } from 'firebase/auth';
import { iniciar } from './firebase';
import { escucharCambios } from './sesion.comun';
import { olvidarTelefono } from '../avisos';
import type { EnlaceCorreo, Usuario } from './tipos';

export * from './sesion.comun';

export const nubeDisponible = true;
export const enlaceCorreoDisponible = false;

// Cliente web de Google del proyecto de Firebase: con él, Google entrega el token que Firebase acepta.
const CLIENTE_WEB = '562300331434-sn6sqnaar6aseflkbspv8lkjlj3uvkb7.apps.googleusercontent.com';
let configurado = false;
function google() {
  if (!configurado) {
    GoogleSignin.configure({ webClientId: CLIENTE_WEB });
    configurado = true;
  }
  return GoogleSignin;
}

export function escucharSesion(alCambiar: (u: Usuario | null) => void): () => void {
  return escucharCambios(alCambiar);
}

export async function entrarConGoogle(): Promise<void> {
  const g = google();
  try {
    await g.hasPlayServices({ showPlayServicesUpdateDialog: true });
    const r = await g.signIn();
    if (!isSuccessResponse(r)) return; // cerró el selector
    const token = r.data.idToken;
    if (!token) throw Object.assign(new Error('sin token'), { code: 'auth/internal-error' });
    await signInWithCredential(iniciar().auth, GoogleAuthProvider.credential(token));
  } catch (e) {
    if (isErrorWithCode(e) && (e.code === statusCodes.SIGN_IN_CANCELLED || e.code === statusCodes.IN_PROGRESS)) return;
    throw e;
  }
}

export async function cerrarSesion(): Promise<void> {
  // Este teléfono deja de recibir los avisos de esa cuenta.
  await olvidarTelefono();
  await signOut(iniciar().auth);
  // Así la próxima vez vuelve a preguntar con qué cuenta entrar.
  await google().signOut().catch(() => {});
}

export async function enviarEnlace(_correo: string): Promise<void> {}
export async function completarEnlace(_correo?: string, _enlace?: string): Promise<EnlaceCorreo> {
  return null;
}
export function esIphone(): boolean {
  return false;
}
export function instalada(): boolean {
  return true;
}
