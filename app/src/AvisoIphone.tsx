// Web en iPhone: la primera vez, explica cómo agregarla al inicio. Se cierra y no vuelve a salir.
import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { color, e, fuente } from './tema';

const CLAVE = 'veredicto:aviso-iphone-cerrado';

function esIphoneSinInstalar(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const instalada = (navigator as { standalone?: boolean }).standalone === true || window.matchMedia?.('(display-mode: standalone)').matches;
  return ios && !instalada;
}

export function AvisoIphone() {
  const [ver, setVer] = useState(false);
  useEffect(() => {
    if (!esIphoneSinInstalar()) return;
    AsyncStorage.getItem(CLAVE).then((v) => setVer(v !== 'si')).catch(() => setVer(true));
  }, []);
  if (!ver) return null;
  const cerrar = () => {
    setVer(false);
    AsyncStorage.setItem(CLAVE, 'si').catch(() => {});
  };
  return (
    <View style={[e.tarjeta, { flexDirection: 'row', alignItems: 'flex-start', borderColor: color.lima }]}>
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={e.seccion}>Agrégala a tu inicio</Text>
        <Text style={e.parrafo}>Compartir › Agregar a pantalla de inicio. Se abre como una app, a pantalla completa.</Text>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Cerrar aviso" onPress={cerrar} hitSlop={12} style={{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ fontFamily: fuente.negrita, fontSize: 22, color: color.secundario }}>×</Text>
      </Pressable>
    </View>
  );
}
