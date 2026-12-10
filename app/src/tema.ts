import { StyleSheet } from 'react-native';

export const color = {
  fondo: '#0F1722',
  tarjeta: '#18222F',
  borde: '#2A3748',
  texto: '#F2F5F9',
  secundario: '#A8B6C8',
  lima: '#C6F24E',
  sobreLima: '#0F1722',
  fallo: '#FF7A7A',
};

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
