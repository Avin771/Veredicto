import { useEffect } from 'react';
import { Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Boton, Logo } from '../componentes';
import { color, e, fuente } from '../tema';

/** Pantalla de inicio: logo, nombre y lema. Pasa sola después de un segundo. */
export function Inicio({ alTerminar }: { alTerminar: () => void }) {
  useEffect(() => {
    const reloj = setTimeout(alTerminar, 1000);
    return () => clearTimeout(reloj);
  }, [alTerminar]);

  return (
    <View style={[e.pantalla, { alignItems: 'center', justifyContent: 'center', gap: 18 }]}>
      <Logo />
      <Text style={{ fontFamily: fuente.titulo, fontSize: 38, color: color.texto }}>Veredicto</Text>
      <Text style={{ fontFamily: fuente.texto, fontSize: 15, color: color.secundario }}>Cada pick, un juicio.</Text>
    </View>
  );
}

/** Aviso que solo sale la primera vez. */
export function Aviso({ alAceptar }: { alAceptar: () => void }) {
  const insets = useSafeAreaInsets();
  const parrafo = { fontFamily: fuente.texto, fontSize: 17, lineHeight: 25, color: color.texto };
  return (
    <View style={[e.pantalla, { paddingHorizontal: 20, paddingTop: insets.top + 28, paddingBottom: insets.bottom + 20 }]}>
      <View style={{ flex: 1, justifyContent: 'center', gap: 18 }}>
        <Text style={e.h1} accessibilityRole="header">Antes de empezar</Text>
        <Text style={[parrafo, { fontFamily: fuente.negrita }]}>Solo para mayores de 18 años.</Text>
        <Text style={parrafo}>Aquí nada es seguro: cada pick es una probabilidad y puede fallar.</Text>
        <Text style={parrafo}>Apuesta solo lo que puedas permitirte perder.</Text>
      </View>
      <Boton texto="Soy mayor de 18, entendido" alPresionar={alAceptar} />
    </View>
  );
}
