// Android: el video con premio de AdMob que desbloquea el pick extra del día.
// En la versión de producción (canal "produccion") usa el ID real de anuncios.json; en todas las demás,
// el video de prueba de Google ("Test Ad"), que se puede tocar sin riesgo.
import * as Updates from 'expo-updates';
import mobileAds, { AdEventType, AdsConsent, RewardedAd, RewardedAdEventType, TestIds } from 'react-native-google-mobile-ads';
import ids from '../anuncios.json';

export const anunciosDisponibles = true;

const produccion = Updates.channel === 'produccion';
/** Producción sin ID real: no se muestra nada (nunca un anuncio de prueba en producción). */
const ID_BONIFICADO: string | null = produccion ? ids.bonificado || null : TestIds.REWARDED;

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
  });
}
