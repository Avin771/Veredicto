// Decoración navideña: luces arriba, arbolitos y nieve. Solo se dibuja mientras dura el tema (ver logica/navidad.ts).
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { useMenosMovimiento } from './componentes';
import { navidad } from './tema';

const ROJO = '#E5484D', DORADO = '#F2C94C', VERDE = '#C6F24E', BLANCO = '#F2F5F9';
const LUCES = [ROJO, DORADO, VERDE, BLANCO];
const oculto = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants', 'aria-hidden': true } as const;

/** Guirnalda de luces de lado a lado. Dos grupos de focos se turnan para brillar. */
export function Luces() {
  const { width } = useWindowDimensions();
  const quieto = useMenosMovimiento();
  const brillo = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (!navidad || quieto) return brillo.setValue(1);
    const paso = (toValue: number) => Animated.timing(brillo, { toValue, duration: 1100, easing: Easing.inOut(Easing.quad), useNativeDriver: true });
    const ciclo = Animated.loop(Animated.sequence([paso(0.35), paso(1)]));
    ciclo.start();
    return () => ciclo.stop();
  }, [quieto, brillo]);
  if (!navidad) return null;

  const tramos = Math.max(4, Math.round(width / 90));
  const ancho = width / tramos;
  const cable = Array.from({ length: tramos }, (_, i) => `M${i * ancho} 2 Q${(i + 0.5) * ancho} 20 ${(i + 1) * ancho} 2`).join(' ');
  const focos = Array.from({ length: tramos * 2 }, (_, i) => {
    const t = i % 2 ? 0.72 : 0.28;
    return { x: (Math.floor(i / 2) + t) * ancho, y: 2 + 36 * t * (1 - t), tono: LUCES[i % LUCES.length] };
  });
  const grupo = (resto: number) =>
    focos.map((f, i) => (i % 2 === resto ? (
      <Path key={i} d={`M${f.x} ${f.y} c4 3 4 9 0 12 c-4 -3 -4 -9 0 -12z`} fill={f.tono} />
    ) : null));
  const capa = { position: 'absolute', top: 0, left: 0 } as const;
  return (
    <View {...oculto} style={{ height: 24, pointerEvents: 'none' }}>
      <Svg width={width} height={24} style={capa}>
        <Path d={cable} fill="none" stroke="#4C7A66" strokeWidth={1.5} />
        {grupo(0)}
      </Svg>
      <Animated.View style={[capa, { opacity: brillo }]}>
        <Svg width={width} height={24}>{grupo(1)}</Svg>
      </Animated.View>
    </View>
  );
}

function Arbol({ x, base, alto, tono, adornos }: { x: number; base: number; alto: number; tono: string; adornos?: boolean }) {
  const a = alto / 60;
  const p = (dx: number, dy: number) => `${x + dx * a} ${base - dy * a}`;
  return (
    <>
      <Rect x={x - 3 * a} y={base - 8 * a} width={6 * a} height={8 * a} fill="#7A5236" />
      <Path d={`M${p(0, 60)} L${p(12, 41)} L${p(7, 41)} L${p(17, 24)} L${p(11, 24)} L${p(22, 7)} L${p(-22, 7)} L${p(-11, 24)} L${p(-17, 24)} L${p(-7, 41)} L${p(-12, 41)}z`} fill={tono} />
      {adornos && (
        <>
          <Circle cx={x - 2 * a} cy={base - 44 * a} r={2 * a} fill={ROJO} />
          <Circle cx={x + 6 * a} cy={base - 30 * a} r={2.2 * a} fill={DORADO} />
          <Circle cx={x - 7 * a} cy={base - 27 * a} r={2.2 * a} fill={BLANCO} />
          <Circle cx={x + 11 * a} cy={base - 13 * a} r={2.4 * a} fill={ROJO} />
          <Circle cx={x - 2 * a} cy={base - 15 * a} r={2.4 * a} fill={DORADO} />
          <Circle cx={x - 13 * a} cy={base - 12 * a} r={2.4 * a} fill={ROJO} />
          <Path transform={`translate(${x} ${base - 62 * a}) scale(${a})`} d="M0 -7 L2 -2.2 L7 -2 L3 1.2 L4.4 6 L0 3.2 L-4.4 6 L-3 1.2 L-7 -2 L-2 -2.2z" fill={DORADO} />
        </>
      )}
    </>
  );
}

/** Arbolito al lado del título de Hoy. */
export function ArbolTitulo() {
  if (!navidad) return null;
  return (
    <View {...oculto} style={{ position: 'absolute', right: 4, bottom: 0, pointerEvents: 'none' }}>
      <Svg width={64} height={88} viewBox="0 0 64 88">
        <Arbol x={32} base={84} alto={72} tono="#2E7058" adornos />
        <Path d="M4 85 Q32 77 60 85 Q62 88 58 88 L6 88 Q2 88 4 85z" fill="#DCE9E4" />
      </Svg>
    </View>
  );
}

/** Bosquecito nevado al final de cada pantalla. */
export function Bosque() {
  if (!navidad) return null;
  return (
    <View {...oculto} style={{ alignItems: 'center', marginTop: 10, pointerEvents: 'none' }}>
      <Svg width="100%" height={104} viewBox="0 0 320 104">
        <Arbol x={42} base={92} alto={48} tono="#24584A" />
        <Arbol x={86} base={94} alto={66} tono="#2E7058" adornos />
        <Arbol x={126} base={92} alto={42} tono="#24584A" />
        <Arbol x={206} base={92} alto={52} tono="#24584A" />
        <Arbol x={246} base={94} alto={76} tono="#2E7058" adornos />
        <Arbol x={286} base={92} alto={44} tono="#24584A" />
        <Path d="M10 96 Q90 82 165 93 T310 94 Q318 100 306 101 L16 101 Q4 101 10 96z" fill="#DCE9E4" />
      </Svg>
    </View>
  );
}

const COPOS = Array.from({ length: 14 }, (_, i) => ({
  x: ((i * 37) % 100) / 100,
  tamano: 3 + (i % 3) * 1.5,
  dura: 11000 + ((i * 1700) % 8000),
  fase: ((i * 29) % 100) / 100,
}));

/** Nieve suave por encima de la pantalla; no estorba los toques. */
export function Nieve() {
  const quieto = useMenosMovimiento();
  const { width, height } = useWindowDimensions();
  if (!navidad || quieto) return null;
  return (
    <View {...oculto} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, overflow: 'hidden', pointerEvents: 'none' }}>
      {COPOS.map((c, i) => <Copo key={i} {...c} ancho={width} alto={height} />)}
    </View>
  );
}

function Copo({ x, tamano, dura, fase, ancho, alto }: (typeof COPOS)[number] & { ancho: number; alto: number }) {
  const [t] = useState(() => new Animated.Value(fase));
  useEffect(() => {
    let vivo = true;
    // La primera caída empieza a media pantalla, para que no salgan todos juntos.
    const caer = (desde: number) => {
      t.setValue(desde);
      Animated.timing(t, { toValue: 1, duration: dura * (1 - desde), easing: Easing.linear, useNativeDriver: true }).start(({ finished }) => {
        if (finished && vivo) caer(0);
      });
    };
    caer(fase);
    return () => {
      vivo = false;
      t.stopAnimation();
    };
  }, [t, dura, fase]);
  return (
    <Animated.View
      style={{
        position: 'absolute', top: -10, left: x * ancho, width: tamano, height: tamano, borderRadius: tamano, backgroundColor: '#FFFFFF', opacity: 0.45,
        transform: [
          { translateY: t.interpolate({ inputRange: [0, 1], outputRange: [0, alto + 20] }) },
          { translateX: t.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: [0, 12, 0, -12, 0] }) },
        ],
      }}
    />
  );
}
