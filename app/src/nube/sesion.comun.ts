// Lo que hacen igual la web y Android: Premium, picks desde Firestore, administración y borrar la cuenta.
// Cada plataforma pone su propia forma de entrar (sesion.web.ts y sesion.ts).
import { deleteUser, onAuthStateChanged } from 'firebase/auth';
import { Timestamp, collection, deleteDoc, onSnapshot, doc, getDoc, getDocs, query, runTransaction, setDoc, where } from 'firebase/firestore';
import type { EntradaPremium } from '../logica/premium';
import { HISTORIAL_DESDE, inicioDelDia, juntar, marcar, publicoDeFirebase, type DocPublico, type Marca, type PicksDelDia } from '../logica/nube.ts';
import { leerPick, type Pick } from '../logica/picks';
import { iniciar } from './firebase';
import type { DescargaNube, EstadoPremium, Usuario } from './tipos';

export const aUsuario = (u: { email: string | null; emailVerified: boolean } | null): Usuario | null =>
  u?.email ? { correo: u.email.toLowerCase(), verificado: u.emailVerified } : null;

export function escucharCambios(alCambiar: (u: Usuario | null) => void): () => void {
  return onAuthStateChanged(iniciar().auth, (u) => alCambiar(aUsuario(u)));
}

/** Avisa cuando cambian los picks de esos días (por ejemplo, al marcarse un resultado). Solo gasta una lectura por cambio. */
export function escucharDias(dias: string[], alCambiar: () => void): () => void {
  const { db } = iniciar();
  const quitar = dias.map((dia) => {
    let antes: string | null = null;
    let cortar = () => {};
    let reloj: ReturnType<typeof setTimeout> | undefined;
    const escuchar = () => {
      cortar = onSnapshot(
        doc(db, 'picks_publicos', dia),
        (d) => {
          if (d.metadata.fromCache) return;
          const ahora = JSON.stringify([d.data()?.gratis, d.data()?.resultados]);
          if (antes !== null && antes !== ahora) alCambiar();
          antes = ahora;
        },
        // El día aún no está abierto, o se cortó: se intenta de nuevo en un minuto.
        () => {
          reloj = setTimeout(escuchar, 60_000);
        },
      );
    };
    escuchar();
    return () => {
      if (reloj) clearTimeout(reloj);
      cortar();
    };
  });
  return () => quitar.forEach((q) => q());
}

/** El pick extra del día (el 2.º Premium), para quien vio el video. null si ese día no hay. */
export async function leerPickExtra(dia: string): Promise<Pick | null> {
  try {
    const d = await getDoc(doc(iniciar().db, 'picks_extra', dia));
    const p = d.exists() ? d.data().pick : null;
    return p ? leerPick(p) : null;
  } catch {
    return null;
  }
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
  await deleteDoc(doc(db, 'avisos', u.uid)).catch(() => {});
  await deleteUser(u);
}

export async function leerPremium(u: Usuario | null): Promise<EstadoPremium> {
  if (!u || !u.verificado) return { activo: false, hasta: null };
  try {
    const d = await getDoc(doc(iniciar().db, 'premium', u.correo));
    if (!d.exists()) return { activo: false, hasta: null };
    const datos = d.data();
    const hasta = (datos.hasta as Timestamp | undefined)?.toMillis() ?? null;
    const texto = (v: unknown) => (typeof v === 'string' ? v : undefined);
    return { activo: hasta !== null && hasta > Date.now(), hasta, tipo: texto(datos.tipo), plan: texto(datos.plan) };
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
