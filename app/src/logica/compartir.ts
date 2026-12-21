// Lo que lleva la imagen "Compartir": el día en una tarjeta.
import { nombreDia } from './fechas.ts';
import type { Pick } from './picks.ts';

export interface TarjetaDia {
  fecha: string; // "Lunes 21 dic"
  titular: string; // "6 de 6" o "5 aciertos"
  lineas: { acerto: boolean; texto: string }[];
}

/**
 * Los picks terminados del día. Quien no tiene Premium solo comparte los gratis.
 * Si ese día hubo picks retirados, el titular dice solo los aciertos (igual que el Historial).
 */
export function tarjetaDelDia(picks: Pick[], dia: string, conPremium: boolean, conOcultos: boolean): TarjetaDia | null {
  const delDia = picks
    .filter((p) => p.inicio.startsWith(dia) && !p.ocultoEnHistorial && (conPremium || p.tipo === 'gratis'))
    .filter((p) => p.estado === 'acertado' || p.estado === 'fallado')
    .sort((a, b) => a.inicio.localeCompare(b.inicio));
  if (delDia.length === 0) return null;
  const acertados = delDia.filter((p) => p.estado === 'acertado').length;
  return {
    fecha: nombreDia(dia),
    titular: conOcultos ? `${acertados} ${acertados === 1 ? 'acierto' : 'aciertos'}` : `${acertados} de ${delDia.length}`,
    lineas: delDia.map((p) => ({ acerto: p.estado === 'acertado', texto: `${p.partido} · ${p.pick}` })),
  };
}

export const PIE = 'Cada pick, un juicio · Solo +18';
export const DIRECCION = 'https://veredicto.web.app';

/** La misma tarjeta, en texto (para WhatsApp desde Android). */
export function textoDeTarjeta(t: TarjetaDia): string {
  return [`Veredicto · ${t.fecha}`, t.titular, '', ...t.lineas.map((l) => `${l.acerto ? '✅' : '❌'} ${l.texto}`), '', PIE, DIRECCION].join('\n');
}
