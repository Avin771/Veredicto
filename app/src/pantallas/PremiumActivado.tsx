// "¡Ya eres Premium!": sale una sola vez, al activarse el Premium (compra en Play o por la lista).
// Confeti, insignia con rebote y dos ondas, textos y ventajas escalonados, y el botón al final (~1.8 s).
// Con "reducir animaciones" del sistema, todo aparece quieto y sin confeti.
import { useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, Platform, Pressable, Text, Vibration, View, useWindowDimensions } from 'react-native';
import Svg, { Defs, Path, Polyline, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useMenosMovimiento } from '../componentes';
import { color, fuente } from '../tema';

const nativo = Platform.OS !== 'web';
const VENTAJAS = ['4 picks premium cada día', 'El pick más probable del día', 'Análisis completo de cada pick', 'Sin anuncios'];
const DORADO = '#F5C451';
const AZUL = '#7AB8FF';
const COLORES = [color.lima, color.lima, color.lima, color.texto, DORADO, AZUL];

/** 28 piezas de confeti, siempre las mismas (como en el boceto). */
const CONFETI = Array.from({ length: 28 }, (_, i) => {
  const r = (n: number) => ((Math.sin(i * 12.9898 + n * 78.233) * 43758.5453) % 1 + 1) % 1;
  return {
    izquierda: 4 + r(1) * 91,
    ancho: [6, 8, 10][Math.floor(r(2) * 3)],
    alto: [6, 10, 14][Math.floor(r(3) * 3)],
    color: COLORES[Math.floor(r(4) * COLORES.length)],
    dx: Math.round(r(5) * 80 - 40),
    giro: Math.round(r(6) * 360),
    dura: 1800 + r(7) * 1000,
    espera: 250 + r(8) * 900,
  };
});

/** Entra subiendo 14 px y apareciendo, después de "espera" ms. */
function Entra({ espera, dura = 450, quieto, children, estilo }: { espera: number; dura?: number; quieto: boolean; children: React.ReactNode; estilo?: object }) {
  const v = useRef(new Animated.Value(quieto ? 1 : 0)).current;
  useEffect(() => {
    if (quieto) return v.setValue(1);
    Animated.timing(v, { toValue: 1, duration: dura, delay: espera, easing: Easing.out(Easing.cubic), useNativeDriver: nativo }).start();
  }, [quieto]);
  return (
    <Animated.View style={[estilo, { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }] }]}>
      {children}
    </Animated.View>
  );
}

function Pieza({ p, alto }: { p: (typeof CONFETI)[number]; alto: number }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: p.dura, delay: p.espera, easing: Easing.in(Easing.quad), useNativeDriver: nativo }).start();
  }, []);
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute', top: -20, left: `${p.izquierda}%`, width: p.ancho, height: p.alto, borderRadius: 2, backgroundColor: p.color,
        opacity: v.interpolate({ inputRange: [0, 0.01, 1], outputRange: [0, 1, 0] }),
        transform: [
          { translateX: v.interpolate({ inputRange: [0, 1], outputRange: [0, p.dx] }) },
          { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, alto * 0.75] }) },
          { rotate: v.interpolate({ inputRange: [0, 1], outputRange: [`${p.giro}deg`, `${p.giro + 540}deg`] }) },
        ],
      }}
    />
  );
}

function Onda({ espera, quieto }: { espera: number; quieto: boolean }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!quieto) Animated.timing(v, { toValue: 1, duration: 1200, delay: espera, easing: Easing.out(Easing.cubic), useNativeDriver: nativo }).start();
  }, [quieto]);
  if (quieto) return null;
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute', top: 0, left: 0, width: 132, height: 132, borderRadius: 36, borderWidth: 3, borderColor: color.lima,
        opacity: v.interpolate({ inputRange: [0, 0.01, 1], outputRange: [0, 0.9, 0] }),
        transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.6, 2.4] }) }],
      }}
    />
  );
}

function Palomita() {
  return (
    <View style={{ width: 26, height: 26, borderRadius: 8, backgroundColor: color.lima, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={16} height={16} viewBox="0 0 96 96">
        <Polyline points="24,50 42,68 74,30" fill="none" stroke={color.sobreLima} strokeWidth={13} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    </View>
  );
}

interface Props {
  desbloqueados: string;
  plan: string;
  arriba: number;
  abajo: number;
  alVerPicks: () => void;
}

export function PremiumActivado({ desbloqueados, plan, arriba, abajo, alVerPicks }: Props) {
  const quieto = useMenosMovimiento();
  const { height } = useWindowDimensions();
  const insignia = useRef(new Animated.Value(quieto ? 1 : 0)).current;
  const brillo = useRef(new Animated.Value(0.5)).current;

  useEffect(() => {
    // Vibración corta cuando la insignia aparece (solo en el teléfono: los navegadores la bloquean).
    const vibrar = setTimeout(() => nativo && Vibration.vibrate(40), quieto ? 0 : 300);
    if (quieto) return () => clearTimeout(vibrar);
    Animated.timing(insignia, { toValue: 1, duration: 700, easing: Easing.bezier(0.2, 0.8, 0.3, 1.2), useNativeDriver: nativo }).start();
    const latido = Animated.loop(
      Animated.sequence([
        Animated.timing(brillo, { toValue: 1, duration: 1200, easing: Easing.inOut(Easing.sin), useNativeDriver: nativo }),
        Animated.timing(brillo, { toValue: 0.5, duration: 1200, easing: Easing.inOut(Easing.sin), useNativeDriver: nativo }),
      ]),
    );
    latido.start();
    return () => {
      clearTimeout(vibrar);
      latido.stop();
    };
  }, [quieto]);

  const confeti = useMemo(() => (quieto ? null : CONFETI.map((p, i) => <Pieza key={i} p={p} alto={height} />)), [quieto, height]);

  return (
    <View
      accessibilityViewIsModal
      style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 50, backgroundColor: color.fondo, overflow: 'hidden', paddingTop: arriba, paddingBottom: abajo + 20 }}
    >
      {/* Brillo verde que late detrás de la insignia */}
      <Animated.View pointerEvents="none" style={{ position: 'absolute', top: arriba + 40, alignSelf: 'center', width: 420, height: 420, opacity: brillo }}>
        <Svg width={420} height={420}>
          <Defs>
            <RadialGradient id="brillo" cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor={color.lima} stopOpacity={0.7} />
              <Stop offset="0.65" stopColor={color.lima} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Rect width={420} height={420} fill="url(#brillo)" />
        </Svg>
      </Animated.View>
      {confeti}

      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28 }}>
        <View style={{ width: 132, height: 132 }}>
          <Onda espera={450} quieto={quieto} />
          <Onda espera={750} quieto={quieto} />
          <Animated.View
            accessibilityRole="image"
            accessibilityLabel="Insignia Premium"
            style={{
              width: 132, height: 132, borderRadius: 36, backgroundColor: color.lima, alignItems: 'center', justifyContent: 'center',
              shadowColor: color.lima, shadowOpacity: 0.55, shadowRadius: 30, elevation: 12,
              transform: [
                { scale: insignia.interpolate({ inputRange: [0, 0.6, 1], outputRange: [0, 1.18, 1] }) },
                { rotate: insignia.interpolate({ inputRange: [0, 0.6, 1], outputRange: ['-20deg', '6deg', '0deg'] }) },
              ],
            }}
          >
            <Svg width={62} height={62} viewBox="0 0 24 24">
              <Path d="M3 7l4.5 4L12 4l4.5 7L21 7l-2 12H5z" fill={color.sobreLima} />
            </Svg>
          </Animated.View>
        </View>

        <Entra espera={550} dura={500} quieto={quieto}>
          <Text accessibilityRole="header" style={{ marginTop: 34, fontFamily: fuente.titulo, fontSize: 34, lineHeight: 38, color: color.texto, textAlign: 'center' }}>
            ¡Ya eres Premium!
          </Text>
        </Entra>
        <Entra espera={700} dura={500} quieto={quieto}>
          <Text style={{ marginTop: 10, fontFamily: fuente.texto, fontSize: 15, lineHeight: 22, color: color.secundario, textAlign: 'center' }}>{desbloqueados}</Text>
        </Entra>

        <View style={{ alignSelf: 'stretch', marginTop: 28, backgroundColor: color.tarjeta, borderColor: color.borde, borderWidth: 1, borderRadius: 16, padding: 18, gap: 14 }}>
          {VENTAJAS.map((v, i) => (
            <Entra key={v} espera={1000 + i * 180} dura={400} quieto={quieto} estilo={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Palomita />
              <Text style={{ fontFamily: fuente.media, fontSize: 15, lineHeight: 21, color: color.texto }}>{v}</Text>
            </Entra>
          ))}
        </View>

        <Entra espera={1800} dura={500} quieto={quieto} estilo={{ alignSelf: 'stretch', marginTop: 26 }}>
          <Pressable
            accessibilityRole="button"
            onPress={alVerPicks}
            style={({ pressed }) => ({ height: 52, borderRadius: 14, backgroundColor: color.lima, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.85 : 1 })}
          >
            <Text style={{ fontFamily: fuente.negrita, fontSize: 16, color: color.sobreLima }}>Ver mis picks premium</Text>
          </Pressable>
        </Entra>
        <Entra espera={2000} dura={500} quieto={quieto}>
          <Text style={{ marginTop: 14, fontFamily: fuente.texto, fontSize: 12, lineHeight: 17, color: color.secundario, textAlign: 'center' }}>{plan}</Text>
        </Entra>
      </View>
    </View>
  );
}
