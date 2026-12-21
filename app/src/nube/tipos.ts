// Lo que la app necesita de la cuenta y de Firebase, igual en web y en Android.
import type { ArchivoPicks } from '../logica/picks';

export interface Usuario {
  correo: string;
  verificado: boolean;
}

export interface EstadoPremium {
  activo: boolean;
  /** Hasta cuándo (milisegundos), si está en la lista. */
  hasta: number | null;
  /** fundador, privado, permanente o play. */
  tipo?: string;
  /** Solo en suscripciones de Play: mensual, trimestral o anual. */
  plan?: string;
}

export interface DescargaNube {
  archivo: ArchivoPicks;
  /** Solo lo público, para guardar en el teléfono. Los Premium nunca se guardan. */
  publicosTexto: string;
}

/** Resultado de abrir un enlace de correo. "pide-correo": se abrió en otro navegador y falta escribir el correo. */
export type EnlaceCorreo = 'listo' | 'pide-correo' | null;
