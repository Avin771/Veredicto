// "¿Te avisamos?": hoja que sube desde abajo sobre Hoy (boceto PermisoAvisos).
// El permiso del sistema se pide recién al tocar "Sí, avísame".
import { useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, Text, View } from 'react-native';
import Svg, { Path, Polyline } from 'react-native-svg';
import { useMenosMovimiento } from '../componentes';
import { color, fuente } from '../tema';

function Ejemplo({ titulo, detalle, espera, quieto }: { titulo: string; detalle: string; espera: number; quieto: boolean }) {
  const v = useRef(new Animated.Value(quieto ? 1 : 0)).current;
  useEffect(() => {
    if (quieto) return v.setValue(1);
    Animated.timing(v, { toValue: 1, duration: 450, delay: espera, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
  }, [quieto]);
  return (
    <Animated.View
      style={{
        opacity: v,
        transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }],
        flexDirection: 'row', gap: 10, alignItems: 'flex-start', backgroundColor: color.suave, borderColor: color.borde, borderWidth: 1, borderRadius: 14, padding: 12,
      }}
      accessible
      accessibilityLabel={`Ejemplo de aviso: ${titulo}. ${detalle}`}
    >
      <View style={{ width: 30, height: 30, borderRadius: 9, backgroundColor: color.lima, alignItems: 'center', justifyContent: 'center' }}>
        <Svg width={18} height={18} viewBox="0 0 96 96">
          <Polyline points="24,30 46,68 74,26" fill="none" stroke={color.fondo} strokeWidth={12} strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text style={{ fontFamily: fuente.texto, fontSize: 12, color: color.secundario }}>Veredicto</Text>
          <Text style={{ fontFamily: fuente.texto, fontSize: 12, color: color.secundario }}>ahora</Text>
        </View>
        <Text style={{ fontFamily: fuente.negrita, fontSize: 14, color: color.texto }}>{titulo}</Text>
        <Text style={{ fontFamily: fuente.texto, fontSize: 13, color: color.secundario }}>{detalle}</Text>
      </View>
    </Animated.View>
  );
}

export function TeAvisamos({ abajo, ocupado, alAceptar, alRechazar }: { abajo: number; ocupado: boolean; alAceptar: () => void; alRechazar: () => void }) {
  const quieto = useMenosMovimiento();
  const sube = useRef(new Animated.Value(quieto ? 1 : 0)).current;
  const campana = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (quieto) return sube.setValue(1);
    Animated.timing(sube, { toValue: 1, duration: 450, easing: Easing.bezier(0.2, 0.8, 0.3, 1), useNativeDriver: true }).start();
    // La campana se mueve una vez: 14°, -12°, 8°, -4°, 0°.
    Animated.sequence([
      Animated.delay(500),
      ...[1, -0.86, 0.57, -0.29, 0].map((x) => Animated.timing(campana, { toValue: x, duration: 180, easing: Easing.inOut(Easing.quad), useNativeDriver: true })),
    ]).start();
  }, [quieto]);

  return (
    <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'flex-end' }} accessibilityViewIsModal>
      <Pressable style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(5,8,12,0.6)' }} onPress={alRechazar} accessibilityLabel="Cerrar" />
      <Animated.View
        style={{
          transform: [{ translateY: sube.interpolate({ inputRange: [0, 1], outputRange: [600, 0] }) }],
          backgroundColor: color.tarjeta, borderTopColor: color.borde, borderTopWidth: 1, borderTopLeftRadius: 26, borderTopRightRadius: 26,
          paddingTop: 14, paddingHorizontal: 22, paddingBottom: 26 + abajo, gap: 14,
        }}
      >
        <View style={{ alignSelf: 'center', width: 40, height: 5, borderRadius: 99, backgroundColor: color.borde }} />
        <View style={{ alignSelf: 'center', width: 76, height: 76, borderRadius: 22, backgroundColor: color.lima, alignItems: 'center', justifyContent: 'center', shadowColor: color.lima, shadowOpacity: 0.5, shadowRadius: 17, elevation: 10 }}>
          <Animated.View style={{ transform: [{ translateY: -15 }, { rotate: campana.interpolate({ inputRange: [-1, 1], outputRange: ['-14deg', '14deg'] }) }, { translateY: 15 }] }}>
            <Svg width={44} height={44} viewBox="0 0 24 24" fill="none" stroke={color.fondo} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
              <Path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
              <Path d="M13.7 21a2 2 0 0 1-3.4 0" />
            </Svg>
          </Animated.View>
        </View>
        <Text style={{ marginTop: 4, fontFamily: fuente.titulo, fontSize: 26, lineHeight: 30, color: color.texto, textAlign: 'center' }} accessibilityRole="header">
          ¿Te avisamos?
        </Text>
        <Text style={{ fontFamily: fuente.texto, fontSize: 15, lineHeight: 22, color: color.secundario, textAlign: 'center' }}>
          Te avisamos cuando salgan los picks de hoy, y cuando empiece, haya gol y termine el partido de tu pick.
        </Text>
        <Ejemplo titulo="Ya salieron los picks de hoy" detalle="6 picks · el más probable al 63%" espera={600} quieto={quieto} />
        <Ejemplo titulo="Tu pick acertó ✅" detalle="Chelsea vs Aston Villa · Más de 2.5 goles" espera={800} quieto={quieto} />
        <Pressable
          accessibilityRole="button"
          onPress={ocupado ? undefined : alAceptar}
          style={{ marginTop: 6, height: 52, borderRadius: 14, backgroundColor: color.lima, alignItems: 'center', justifyContent: 'center', opacity: ocupado ? 0.7 : 1 }}
        >
          <Text style={{ fontFamily: fuente.negrita, fontSize: 16, color: color.fondo }}>{ocupado ? 'Activando…' : 'Sí, avísame'}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={alRechazar} style={{ height: 40, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontFamily: fuente.negrita, fontSize: 15, color: color.secundario }}>Ahora no</Text>
        </Pressable>
        <Text style={{ fontFamily: fuente.texto, fontSize: 12, color: color.secundario, textAlign: 'center' }}>Puedes cambiarlo cuando quieras en Cuenta.</Text>
      </Animated.View>
    </View>
  );
}
