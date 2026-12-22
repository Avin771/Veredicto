// Avisos (notificaciones) en Android, con Firebase Cloud Messaging.
// El teléfono guarda su "dirección" de avisos en Firestore (avisos/{uid}); el servidor la usa para avisar
// cuando salen los picks, empieza un partido, hay gol (fútbol y NHL) y termina el pick.
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { deleteDoc, doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { iniciar } from './nube/firebase';

export const avisosDisponibles = true;

export interface TiposAvisos {
  picks: boolean; // "Ya salieron los picks de hoy"
  inicio: boolean; // "Empezó el partido"
  gol: boolean; // goles (solo fútbol y NHL)
  resultado: boolean; // acertó o falló
}
export const TODOS: TiposAvisos = { picks: true, inicio: true, gol: true, resultado: true };

export interface Preferencias {
  activo: boolean;
  tipos: TiposAvisos;
}

// Con la app abierta, el aviso también se muestra arriba.
Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

const clavePref = (correo: string) => `veredicto:avisos:${correo}`;

async function prepararCanal() {
  await Notifications.setNotificationChannelAsync('avisos', {
    name: 'Avisos de Veredicto',
    description: 'Picks del día, inicio de partido, goles y resultado de tus picks.',
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 120, 80, 120],
    lightColor: '#C6F24E',
  }).catch(() => {});
}

/** ¿El sistema ya dio permiso para mostrar avisos? */
export async function hayPermiso(): Promise<boolean> {
  const p = await Notifications.getPermissionsAsync().catch(() => null);
  return p?.status === 'granted';
}

/** Pide el permiso del sistema (en Android 13 o más nuevo sale la ventana; antes ya viene dado). */
export async function pedirPermiso(): Promise<boolean> {
  await prepararCanal();
  if (await hayPermiso()) return true;
  const p = await Notifications.requestPermissionsAsync().catch(() => null);
  return p?.status === 'granted';
}

export async function leerPreferencias(correo: string): Promise<Preferencias> {
  try {
    const v = await AsyncStorage.getItem(clavePref(correo));
    if (v) {
      const o = JSON.parse(v) as Partial<Preferencias>;
      return { activo: o.activo === true, tipos: { ...TODOS, ...(o.tipos ?? {}) } };
    }
  } catch {
    // se usa lo de siempre
  }
  return { activo: false, tipos: { ...TODOS } };
}

/**
 * Guarda las preferencias y avisa al servidor. Con "activo" se guarda la dirección del teléfono;
 * sin él, se borra (el servidor deja de avisar).
 */
export async function guardarPreferencias(correo: string, pref: Preferencias): Promise<void> {
  await AsyncStorage.setItem(clavePref(correo), JSON.stringify(pref)).catch(() => {});
  const { auth, db } = iniciar();
  const u = auth.currentUser;
  if (!u) return;
  const ref = doc(db, 'avisos', u.uid);
  if (!pref.activo) {
    await deleteDoc(ref).catch(() => {});
    return;
  }
  await prepararCanal();
  const token = (await Notifications.getDevicePushTokenAsync()).data as string;
  await setDoc(ref, { token, correo: u.email ?? correo, tipos: pref.tipos, actualizado: serverTimestamp() }, { merge: true });
}

/** Al abrir la app: si tenía los avisos activos y el permiso sigue, se renueva la dirección (puede cambiar). */
export async function renovar(correo: string): Promise<void> {
  const pref = await leerPreferencias(correo);
  if (!pref.activo || !(await hayPermiso())) return;
  await guardarPreferencias(correo, pref).catch(() => {});
}

/** Quien vio el video del pick extra también recibe los avisos de ese pick (ese día). */
export async function anotarPickExtra(dia: string): Promise<void> {
  const { auth, db } = iniciar();
  const u = auth.currentUser;
  if (!u) return;
  const pref = u.email ? await leerPreferencias(u.email) : null;
  if (!pref?.activo) return;
  await setDoc(doc(db, 'avisos', u.uid), { extra: dia }, { merge: true }).catch(() => {});
}

/** Al cerrar sesión: el teléfono deja de recibir los avisos de esa cuenta. */
export async function olvidarTelefono(): Promise<void> {
  const { auth, db } = iniciar();
  const u = auth.currentUser;
  if (u) await deleteDoc(doc(db, 'avisos', u.uid)).catch(() => {});
}
