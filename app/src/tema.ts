import { StyleSheet } from 'react-native';
import { esNavidad } from './logica/navidad';

/** Tema navideño: se decide al abrir la app (App.tsx la recarga si cambia mientras está abierta). */
export const navidad = esNavidad();

const normal = {
  fondo: '#0F1722',
  tarjeta: '#18222F',
  borde: '#2A3748',
  /** Fondo de cuadros dentro de una tarjeta. */
  suave: '#202C3B',
  /** Casillas sin resultado del calendario. */
  casilla: '#1B2532',
  texto: '#F2F5F9',
  secundario: '#A8B6C8',
  lima: '#C6F24E',
  sobreLima: '#0F1722',
  fallo: '#FF7A7A',
};

// Verde pino en vez de azul noche; el lima de Veredicto no cambia.
const navideno = { ...normal, fondo: '#0C1F19', tarjeta: '#142D25', borde: '#2B5243', suave: '#1C3A30', casilla: '#17332A', secundario: '#B2C9BF' };

export const color = navidad ? navideno : normal;

// En Android cada grosor de letra es un archivo distinto, por eso se nombra cada uno.
export const fuente = {
  titulo: 'SpaceGrotesk_700Bold',
  texto: 'Inter_400Regular',
  media: 'Inter_500Medium',
  negrita: 'Inter_600SemiBold',
};

export const e = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: color.fondo },
  contenido: { paddingHorizontal: 20, paddingTop: 28, paddingBottom: 24, gap: 14 },
  marca: { fontFamily: fuente.negrita, fontSize: 13, color: color.lima, letterSpacing: 0.5 },
  h1: { fontFamily: fuente.titulo, fontSize: 28, lineHeight: 32, color: color.texto },
  sub: { fontFamily: fuente.texto, fontSize: 14, lineHeight: 20, color: color.secundario },
  tarjeta: {
    backgroundColor: color.tarjeta,
    borderColor: color.borde,
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
    gap: 10,
  },
  tarjetaDestacada: { borderColor: color.lima },
  etiqueta: { fontFamily: fuente.negrita, fontSize: 12, lineHeight: 17, color: color.lima },
  partido: { fontFamily: fuente.texto, fontSize: 14, lineHeight: 20, color: color.secundario },
  pick: { fontFamily: fuente.negrita, fontSize: 20, lineHeight: 28, color: color.texto },
  seccion: { fontFamily: fuente.negrita, fontSize: 16, lineHeight: 23, color: color.texto },
  parrafo: { fontFamily: fuente.texto, fontSize: 14, lineHeight: 20, color: color.secundario },
  nota: { fontFamily: fuente.texto, fontSize: 12, lineHeight: 17, color: color.secundario },
  fila: { flexDirection: 'row', gap: 10 },
  boton: {
    minHeight: 48,
    borderRadius: 12,
    backgroundColor: color.lima,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  botonTexto: { fontFamily: fuente.negrita, fontSize: 15, color: color.sobreLima },
  presionado: { opacity: 0.8 },
});
