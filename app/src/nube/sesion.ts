// Android: todavía lee el archivo público de picks (hasta la APK nueva con Firebase).
// Estas funciones existen para que el código sea el mismo; en Android no hacen nada.
import type { Marca } from '../logica/nube.ts';
import type { EntradaPremium } from '../logica/premium';
import type { Pick } from '../logica/picks';
import type { DescargaNube, EnlaceCorreo, EstadoPremium, Usuario } from './tipos';

export const nubeDisponible = false;
export const enlaceCorreoDisponible = false;

export function escucharSesion(_alCambiar: (u: Usuario | null) => void): () => void {
  return () => {};
}
export async function entrarConGoogle(): Promise<void> {}
export async function enviarEnlace(_correo: string): Promise<void> {}
export async function completarEnlace(_correo?: string, _enlace?: string): Promise<EnlaceCorreo> {
  return null;
}
export async function esAdministrador(_u: Usuario | null): Promise<boolean> {
  return false;
}
export async function picksParaMarcar(_dias: string[]): Promise<{ dia: string; picks: Pick[] }[]> {
  return [];
}
export async function guardarMarca(_dia: string, _id: string, _m: Marca): Promise<void> {}
export async function listarPremium(): Promise<EntradaPremium[]> {
  return [];
}
export async function guardarPremium(_p: EntradaPremium): Promise<void> {}
export async function quitarPremium(_correo: string): Promise<void> {}
export function esIphone(): boolean {
  return false;
}
export function instalada(): boolean {
  return false;
}
export async function cerrarSesion(): Promise<void> {}
export async function eliminarCuenta(): Promise<void> {}
export async function leerPremium(_u: Usuario | null): Promise<EstadoPremium> {
  return { activo: false, hasta: null };
}
export async function descargarNube(_hoy: string, _premium: boolean): Promise<DescargaNube> {
  throw new Error('Firebase no está disponible en esta versión.');
}
export function armarGuardado(_texto: string): null {
  return null;
}
