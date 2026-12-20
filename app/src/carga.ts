// Descarga el archivo de picks y guarda una copia en el teléfono para cuando no haya internet.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { URL_PICKS } from './config';
import { leerArchivo, type ArchivoPicks } from './logica/picks';
import { armarGuardado, descargarNube } from './nube/sesion';

const CLAVE_PICKS = 'veredicto:picks:v1';
const CLAVE_AVISO = 'veredicto:aviso-aceptado';
const ESPERA_MAXIMA_MS = 12000;

export interface Carga {
  archivo: ArchivoPicks;
  /** Cuándo se descargó esta copia (milisegundos). */
  guardadoEn: number;
}

/** La última copia guardada en el teléfono, si hay. */
export async function cargarGuardado(): Promise<Carga | null> {
  try {
    const crudo = await AsyncStorage.getItem(CLAVE_PICKS);
    if (!crudo) return null;
    const { texto, guardadoEn } = JSON.parse(crudo) as { texto: string; guardadoEn: number };
    const archivo = leerArchivo(texto);
    return archivo ? { archivo, guardadoEn } : null;
  } catch {
    return null;
  }
}

/** Descarga la versión más nueva. Lanza un error si no hay internet o el archivo no sirve. */
export async function descargar(): Promise<Carga> {
  const control = new AbortController();
  const reloj = setTimeout(() => control.abort(), ESPERA_MAXIMA_MS);
  try {
    // El "?t=" evita que el teléfono reutilice una copia vieja.
    const respuesta = await fetch(`${URL_PICKS}?t=${Date.now()}`, {
      signal: control.signal,
      headers: { 'Cache-Control': 'no-cache' },
    });
    if (!respuesta.ok) throw new Error(`Respuesta ${respuesta.status}`);
    const texto = await respuesta.text();
    const archivo = leerArchivo(texto);
    if (!archivo) throw new Error('Archivo de picks con formato inválido');
    const guardadoEn = Date.now();
    await AsyncStorage.setItem(CLAVE_PICKS, JSON.stringify({ texto, guardadoEn }));
    return { archivo, guardadoEn };
  } finally {
    clearTimeout(reloj);
  }
}

export async function avisoAceptado(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(CLAVE_AVISO)) === 'si';
  } catch {
    return false;
  }
}

export async function aceptarAviso(): Promise<void> {
  try {
    await AsyncStorage.setItem(CLAVE_AVISO, 'si');
  } catch {
    // Si no se pudo guardar, el aviso volverá a salir la próxima vez: es lo más prudente.
  }
}

// ---- Web (Firebase) ----
// Solo se guarda la parte pública: los Premium nunca quedan guardados en el aparato.

const CLAVE_NUBE = 'veredicto:nube:v1';

export async function cargarGuardadoNube(): Promise<Carga | null> {
  try {
    const crudo = await AsyncStorage.getItem(CLAVE_NUBE);
    if (!crudo) return null;
    const { texto, guardadoEn } = JSON.parse(crudo) as { texto: string; guardadoEn: number };
    const archivo = armarGuardado(texto);
    return archivo ? { archivo, guardadoEn } : null;
  } catch {
    return null;
  }
}

export async function descargarDeNube(hoy: string, premium: boolean): Promise<Carga> {
  const { archivo, publicosTexto } = await descargarNube(hoy, premium);
  const guardadoEn = Date.now();
  await AsyncStorage.setItem(CLAVE_NUBE, JSON.stringify({ texto: publicosTexto, guardadoEn })).catch(() => {});
  return { archivo, guardadoEn };
}
