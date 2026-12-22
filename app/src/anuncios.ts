// Android: los anuncios de AdMob para quien no tiene Premium:
// el video con premio (pick extra), la barra fija de abajo y el intersticial al abrir "Ver por qué".
// En la versión de producción (canal "produccion") usa el ID real de anuncios.json; en todas las demás,
// el video de prueba de Google ("Test Ad"), que se puede tocar sin riesgo.
import * as Updates from 'expo-updates';
import mobileAds, { AdEventType, AdsConsent, InterstitialAd, RewardedAd, RewardedAdEventType, TestIds } from 'react-native-google-mobile-ads';
import ids from '../anuncios.json';

export const anunciosDisponibles = true;

const produccion = Updates.channel === 'produccion';
/** Producción sin ID real: no se muestra nada (nunca un anuncio de prueba en producción). */
const ID_BONIFICADO: string | null = produccion ? ids.bonificado || null : TestIds.REWARDED;
export const ID_BARRA: string | null = produccion ? ids.banner || null : TestIds.ADAPTIVE_BANNER;
const ID_INTERSTICIAL: string | null = produccion ? ids.intersticial || null : TestIds.INTERSTITIAL;

// Reglas del intersticial: nunca en los primeros 3 minutos, como mucho uno cada 3 minutos,
// como mucho 1 de cada 3 veces que abre "Ver por qué", y nunca justo después del video del pick extra.
const TRES_MIN = 3 * 60_000;
const abierta = Date.now();
let ultimoAnuncio = 0;
let aperturas = 0;

let preparado: Promise<boolean> | null = null;

/** Pide el consentimiento si hace falta (aviso de Google) y arranca AdMob. Devuelve si se pueden pedir anuncios. */
export function prepararAnuncios(): Promise<boolean> {
  if (!preparado) {
    preparado = (async () => {
      try {
        const { canRequestAds } = await AdsConsent.gatherConsent();
        if (!canRequestAds) return false;
        await mobileAds().initialize();
        return true;
      } catch {
        // Si el aviso falla (por ejemplo, sin internet), se intenta de nuevo la próxima vez.
        preparado = null;
        return false;
      }
    })();
  }
  return preparado;
}

export type ResultadoVideo = 'premio' | 'cerrado' | 'sin-video';

/** Carga y muestra el video. "premio" solo si lo vio completo. */
export async function verVideo(): Promise<ResultadoVideo> {
  if (!ID_BONIFICADO || !(await prepararAnuncios())) return 'sin-video';
  const anuncio = RewardedAd.createForAdRequest(ID_BONIFICADO);
  return new Promise<ResultadoVideo>((listo) => {
    let gano = false;
    let terminado = false;
    const quitar: (() => void)[] = [];
    const fin = (r: ResultadoVideo) => {
      if (terminado) return;
      terminado = true;
      clearTimeout(reloj);
      quitar.forEach((q) => q());
      listo(r);
    };
    const reloj = setTimeout(() => fin('sin-video'), 20_000); // no cargó a tiempo
    quitar.push(
      anuncio.addAdEventListener(RewardedAdEventType.LOADED, () => {
        clearTimeout(reloj);
        anuncio.show().catch(() => fin('sin-video'));
      }),
      anuncio.addAdEventListener(RewardedAdEventType.EARNED_REWARD, () => {
        gano = true;
      }),
      anuncio.addAdEventListener(AdEventType.CLOSED, () => fin(gano ? 'premio' : 'cerrado')),
      anuncio.addAdEventListener(AdEventType.ERROR, () => fin('sin-video')),
    );
    anuncio.load();
  }).then((r) => {
    ultimoAnuncio = Date.now();
    return r;
  });
}

let intersticial: InterstitialAd | null = null;
let intersticialListo = false;

/** Deja cargado el intersticial para que salga sin esperar al tocar "Ver por qué". */
export async function cargarIntersticial(): Promise<void> {
  if (!ID_INTERSTICIAL || intersticial || !(await prepararAnuncios())) return;
  const a = InterstitialAd.createForAdRequest(ID_INTERSTICIAL);
  intersticial = a;
  a.addAdEventListener(AdEventType.LOADED, () => {
    intersticialListo = true;
  });
  a.addAdEventListener(AdEventType.ERROR, () => {
    intersticial = null;
    intersticialListo = false;
  });
  a.load();
}

/**
 * Al tocar "Ver por qué": si toca, muestra el intersticial y espera a que lo cierre.
 * Si no está cargado o no toca, sigue de inmediato (nunca hace esperar).
 */
export async function intersticialAntesDeAbrir(): Promise<void> {
  const ahora = Date.now();
  aperturas++;
  if (aperturas < 3 || ahora - abierta < TRES_MIN || ahora - ultimoAnuncio < TRES_MIN) return;
  const a = intersticial;
  if (!a || !intersticialListo) {
    cargarIntersticial();
    return;
  }
  intersticial = null;
  intersticialListo = false;
  aperturas = 0;
  await new Promise<void>((listo) => {
    const fin = () => {
      quitar.forEach((q) => q());
      listo();
    };
    const quitar = [a.addAdEventListener(AdEventType.CLOSED, fin), a.addAdEventListener(AdEventType.ERROR, fin)];
    a.show().catch(fin);
  });
  ultimoAnuncio = Date.now();
  cargarIntersticial(); // el siguiente queda listo
}
