// La cuenta de la persona (web): quién entró y si tiene Premium vigente.
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { comprasDisponibles, prepararCompras, restaurar } from '../compras';
import { completarEnlace, escucharSesion, leerPremium, nubeDisponible } from './sesion';
import type { EnlaceCorreo, EstadoPremium, Usuario } from './tipos';

interface Sesion {
  /** undefined mientras se averigua; null si no entró. */
  usuario: Usuario | null | undefined;
  premium: EstadoPremium;
  /** El enlace del correo se abrió en otro navegador: hay que pedir el correo. */
  enlace: EnlaceCorreo;
  /** Termina de entrar con el enlace: el de la página, o uno pegado. */
  terminarEnlace: (correo: string, enlace?: string) => Promise<void>;
  error: string | null;
  setError: (t: string | null) => void;
  /** Vuelve a leer el Premium (por ejemplo, justo después de una compra). */
  recargarPremium: () => Promise<void>;
}

const SIN_PREMIUM: EstadoPremium = { activo: false, hasta: null };
const Contexto = createContext<Sesion>({
  usuario: null, premium: SIN_PREMIUM, enlace: null, terminarEnlace: async () => {}, error: null, setError: () => {}, recargarPremium: async () => {},
});

export function useSesion() {
  return useContext(Contexto);
}

/** Mensajes de Firebase en palabras simples. */
export function mensajeDeError(e: unknown): string {
  const codigo = String((e as { code?: string | number })?.code ?? '');
  if (codigo.includes('invalid-email')) return 'Ese correo no es válido.';
  if (codigo.includes('invalid-action-code') || codigo.includes('expired-action-code')) return 'El enlace ya venció o ya se usó. Pide uno nuevo.';
  if (codigo.includes('network')) return 'Sin conexión. Inténtalo de nuevo.';
  if (codigo.includes('requires-recent-login')) return 'Por seguridad, cierra sesión, vuelve a entrar y borra la cuenta enseguida.';
  if (codigo.includes('too-many-requests') || codigo.includes('quota')) return 'Demasiados intentos. Espera unos minutos.';
  if (codigo.includes('unauthorized-domain') || codigo.includes('operation-not-allowed')) return 'Este modo de entrar todavía no está activado.';
  // El código va al final para poder saber qué pasó si alguien manda una captura.
  return `No se pudo completar. Inténtalo de nuevo.${codigo ? ` (código: ${codigo})` : ''}`;
}

export function ProveedorSesion({ children }: { children: ReactNode }) {
  const [usuario, setUsuario] = useState<Usuario | null | undefined>(nubeDisponible ? undefined : null);
  const [premium, setPremium] = useState<EstadoPremium>(SIN_PREMIUM);
  const [enlace, setEnlace] = useState<EnlaceCorreo>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!nubeDisponible) return;
    completarEnlace().then(setEnlace).catch((e) => setError(mensajeDeError(e)));
    return escucharSesion(async (u) => {
      setPremium(u ? await leerPremium(u) : SIN_PREMIUM);
      setUsuario(u);
    });
  }, []);

  // El Premium puede vencer con la página abierta: se revisa cada 5 minutos.
  useEffect(() => {
    if (!usuario) return;
    const reloj = setInterval(() => leerPremium(usuario).then(setPremium), 5 * 60_000);
    return () => clearInterval(reloj);
  }, [usuario]);

  const usuarioActual = useRef(usuario);
  usuarioActual.current = usuario;
  const recargarPremium = useCallback(async () => {
    const u = usuarioActual.current;
    if (u) setPremium(await leerPremium(u));
  }, []);

  // Android: se escuchan las compras de Google Play desde que abre la app.
  useEffect(() => {
    if (comprasDisponibles) prepararCompras(recargarPremium);
  }, [recargarPremium]);

  // Android: al entrar, se revisa en silencio si esta cuenta de Google Play ya tiene una suscripción
  // (teléfono nuevo, o un aviso de renovación que no llegó). No se hace si tiene un Premium de la lista.
  const correo = usuario?.correo;
  const revisado = useRef<string | null>(null);
  useEffect(() => {
    if (!comprasDisponibles || !correo || revisado.current === correo) return;
    if (premium.activo && premium.tipo !== 'play') return;
    revisado.current = correo;
    restaurar().catch(() => {});
  }, [correo, premium.activo, premium.tipo]);

  const terminarEnlace = useCallback(async (correo: string, enlacePegado?: string) => {
    try {
      setEnlace(await completarEnlace(correo, enlacePegado));
      setError(null);
    } catch (e) {
      setError(mensajeDeError(e));
    }
  }, []);

  return <Contexto.Provider value={{ usuario, premium, enlace, terminarEnlace, error, setError, recargarPremium }}>{children}</Contexto.Provider>;
}
