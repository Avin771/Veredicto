import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Linking, Platform, Pressable, Text, View, type ViewStyle } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { color, e, fuente } from './tema';
import type { Estado, Pick } from './logica/picks';
import { cuotaBajoMinima } from './logica/picks';
import { horaDe } from './logica/fechas';
import { comoSeDecidio, marcadorDe, siglasDe } from './logica/decision';
import { equipos } from './logica/picks';
import { textoBoton } from './logica/partido';
import { cadaCuanto, buscarEnVivo, comoVa, faltaParaMedianoche, inicioMs, tocaSeguir, type EnVivo } from './logica/envivo';

/** Un pick ya decidido (acertado o fallado): la tarjeta y el detalle muestran el resumen. */
export const estaCerrado = (p: Pick) => p.estado === 'acertado' || p.estado === 'fallado';

/** ¿El teléfono tiene "reducir movimiento"? */
export function useMenosMovimiento(): boolean {
  const [menos, setMenos] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled?.().then(setMenos).catch(() => {});
    const s = AccessibilityInfo.addEventListener?.('reduceMotionChanged', setMenos);
    return () => s?.remove?.();
  }, []);
  return menos;
}

/** Sello ACERTADO / FALLADO, girado, con un golpe corto al aparecer (sin animación si se pidió menos movimiento). */
export function Sello({ estado, grande = false, tinta }: { estado: Estado; grande?: boolean; tinta?: string }) {
  const menos = useMenosMovimiento();
  const golpe = useRef(new Animated.Value(menos ? 1 : 0)).current;
  useEffect(() => {
    if (menos) {
      golpe.setValue(1);
      return;
    }
    golpe.setValue(0);
    Animated.timing(golpe, { toValue: 1, duration: 420, useNativeDriver: Platform.OS !== 'web' }).start();
  }, [estado, menos, golpe]);
  if (estado !== 'acertado' && estado !== 'fallado') return null;
  const c = tinta ?? (estado === 'acertado' ? color.lima : color.fallo);
  const texto = estado === 'acertado' ? 'ACERTADO' : 'FALLADO';
  return (
    <Animated.View
      accessible
      accessibilityLabel={texto}
      style={{
        alignSelf: 'center',
        borderWidth: grande ? 4 : 2.5,
        borderColor: c,
        borderRadius: grande ? 12 : 8,
        paddingHorizontal: grande ? 22 : 10,
        paddingVertical: grande ? 8 : 3,
        opacity: golpe,
        transform: [{ rotate: '-14deg' }, { scale: golpe.interpolate({ inputRange: [0, 1], outputRange: [1.6, 1] }) }],
      }}
    >
      <Text style={{ fontFamily: fuente.titulo, fontSize: grande ? 34 : 15, letterSpacing: grande ? 3 : 1.5, color: c }}>{texto}</Text>
    </Animated.View>
  );
}

/** Círculo con las iniciales de un equipo (nunca escudos ni logos). */
export function Iniciales({ texto, lado, tamano = 34 }: { texto: string; lado: 'local' | 'visita'; tamano?: number }) {
  return (
    <View
      style={{ width: tamano, height: tamano, borderRadius: tamano / 2, backgroundColor: lado === 'local' ? color.texto : '#7AB8FF', alignItems: 'center', justifyContent: 'center' }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Text style={{ fontFamily: fuente.negrita, fontSize: tamano * 0.34, color: color.fondo }}>{texto}</Text>
    </View>
  );
}

/** Marcador final: "NAC 1 - 1 MOR" con los círculos de iniciales. Sin goles, el texto del resultado. */
export function MarcadorFinal({ pick, grande = false, tinta = color.texto }: { pick: Pick; grande?: boolean; tinta?: string }) {
  const m = marcadorDe(pick);
  if (!m) return pick.resultado ? <Text style={[e.parrafo, { color: tinta }]}>{pick.resultado}</Text> : null;
  const s = siglasDe(pick);
  const [l, v] = equipos(pick.partido);
  return (
    <View
      accessible
      accessibilityLabel={`Final: ${l} ${m.local}, ${v} ${m.visita}`}
      style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: grande ? 14 : 10 }}
    >
      <Iniciales texto={s.local} lado="local" tamano={grande ? 44 : 34} />
      <Text style={{ fontFamily: fuente.titulo, fontSize: grande ? 40 : 30, color: tinta }}>
        {m.local} - {m.visita}
      </Text>
      <Iniciales texto={s.visita} lado="visita" tamano={grande ? 44 : 34} />
    </View>
  );
}

/** Lo que muestra una tarjeta cuando el pick ya se decidió: sello, marcador y cómo se decidió. */
export function ResumenCerrado({ pick, tinta }: { pick: Pick; tinta?: string }) {
  const frase = comoSeDecidio(pick);
  return (
    <View style={{ gap: 10, paddingVertical: 4 }}>
      <Sello estado={pick.estado} tinta={tinta} />
      <MarcadorFinal pick={pick} tinta={tinta} />
      {frase ? (
        <Text style={[e.parrafo, { textAlign: 'center', color: tinta ?? (pick.estado === 'acertado' ? color.lima : color.fallo) }]}>{frase}</Text>
      ) : null}
    </View>
  );
}

/** Visto bueno oscuro sobre cuadrado lima. */
export function Logo({ tamano = 96 }: { tamano?: number }) {
  return (
    <Svg width={tamano} height={tamano} viewBox="0 0 96 96">
      <Rect width={96} height={96} rx={24} fill={color.lima} />
      <Path d="M24 30L46 68L74 26" fill="none" stroke={color.fondo} strokeWidth={11} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Un número grande con su explicación debajo. */
export function Cifra({ valor, texto, destacada = false }: { valor: string; texto: string; destacada?: boolean }) {
  return (
    <View style={{ flex: 1, gap: 2 }}>
      <Text style={{ fontFamily: fuente.titulo, fontSize: 26, lineHeight: 32, color: destacada ? color.lima : color.texto }}>{valor}</Text>
      <Text style={{ fontFamily: fuente.texto, fontSize: 12, lineHeight: 16, color: color.secundario }}>{texto}</Text>
    </View>
  );
}

/** Botón lleno en lima. Con "contorno": fondo oscuro, borde y letras lima (para acciones secundarias). */
export function Boton({ texto, alPresionar, estilo, contorno = false }: { texto: string; alPresionar: () => void; estilo?: ViewStyle; contorno?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={alPresionar}
      style={({ pressed }) => [e.boton, contorno && { backgroundColor: 'transparent', borderWidth: 2, borderColor: color.lima }, estilo, pressed && e.presionado]}
    >
      <Text style={[e.botonTexto, contorno && { color: color.lima }]}>{texto}</Text>
    </Pressable>
  );
}

const NOMBRE_ESTADO: Record<Estado, string> = {
  pendiente: 'Pendiente',
  acertado: 'Acertó',
  fallado: 'Falló',
  anulado: 'Anulado',
};

/** Pastilla con borde de color: lima si acertó, rojo si falló, gris si sigue pendiente o se anuló. */
export function EtiquetaEstado({ estado, tinta }: { estado: Estado; tinta?: string }) {
  const c = tinta ?? (estado === 'acertado' ? color.lima : estado === 'fallado' ? color.fallo : color.secundario);
  return (
    <View style={{ borderRadius: 999, borderWidth: 1, borderColor: c, paddingHorizontal: 10, paddingVertical: 4 }}>
      <Text style={{ fontFamily: fuente.negrita, fontSize: 12, color: c }}>{NOMBRE_ESTADO[estado]}</Text>
    </View>
  );
}

/** Aviso cuando la cuota que se vio ya no alcanza la mínima. */
export function AvisoCuota({ pick, tinta = color.texto }: { pick: Pick; tinta?: string }) {
  if (!cuotaBajoMinima(pick)) return null;
  return (
    <Text style={[e.nota, { color: tinta }]}>
      La cuota vista ({pick.cuotaVista.toFixed(2)}) está por debajo de la mínima: no conviene tomarlo.
    </Text>
  );
}

const DEPORTE = { futbol: 'FÚTBOL', basquet: 'BÁSQUET', hockey: 'HOCKEY', americano: 'FÚTBOL AMERICANO' } as const;

/** Tarjeta de un pick gratis en la pantalla Hoy. */
export function TarjetaPick({ pick, alVerPorQue, etiqueta = 'GRATIS' }: { pick: Pick; alVerPorQue: () => void; etiqueta?: string }) {
  const vivo = useEnVivo(pick);
  return (
    <View style={[e.tarjeta, e.tarjetaDestacada]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text style={[e.etiqueta, { flex: 1 }]}>
          {DEPORTE[pick.deporte]} · {pick.competicion} · {horaDe(pick.inicio)} · {etiqueta}
        </Text>
        {pick.estado === 'anulado' && <EtiquetaEstado estado={pick.estado} />}
      </View>
      <Text style={e.partido}>{pick.partido}</Text>
      <Text style={e.pick}>{pick.pick}</Text>
      {estaCerrado(pick) ? (
        <ResumenCerrado pick={pick} />
      ) : (
        <>
          <MarcadorEnVivo pick={pick} vivo={vivo} />
          <View style={e.fila}>
            <Cifra valor={`${pick.probabilidad}%`} texto="Probabilidad" destacada />
            <Cifra valor={pick.cuotaVista.toFixed(2)} texto="Cuota vista" />
            <Cifra valor={pick.cuotaMinima.toFixed(2)} texto="Cuota mínima" />
          </View>
          <AvisoCuota pick={pick} />
        </>
      )}
      <Boton texto={textoBoton(pick, vivo)} alPresionar={alVerPorQue} contorno={estaCerrado(pick)} />
    </View>
  );
}

/** Tarjeta vacía para cuando un deporte no tiene pick ese día. */
export function SinPick({ texto, detalle }: { texto: string; detalle?: string }) {
  return (
    <View style={e.tarjeta}>
      <Text style={e.seccion}>{texto}</Text>
      {detalle ? <Text style={e.parrafo}>{detalle}</Text> : null}
    </View>
  );
}

/** Franja que avisa que no hay internet y desde cuándo es lo que se ve. */
export function FranjaSinConexion({ desde }: { desde: string }) {
  return (
    <View style={{ borderRadius: 12, borderWidth: 1, borderColor: color.borde, paddingVertical: 10, paddingHorizontal: 12 }}>
      <Text style={[e.nota, { color: color.texto }]}>Sin conexión · mostrando lo guardado el {desde}.</Text>
    </View>
  );
}

/** Correo tenue repetido sobre los Premium: si alguien comparte una captura, se sabe de qué cuenta salió. */
export function MarcaDeAgua({ texto, tinta = 'rgba(242,245,249,0.10)' }: { texto: string; tinta?: string }) {
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, overflow: 'hidden', justifyContent: 'space-around', alignItems: 'center' }}>
      {[0, 1, 2].map((i) => (
        <Text
          key={i}
          selectable={false}
          style={{ fontFamily: fuente.negrita, fontSize: 15, color: tinta, transform: [{ rotate: '-18deg' }] }}
        >
          {texto}
        </Text>
      ))}
    </View>
  );
}

/** Candado de Premium para quien no lo tiene. */
export function Candado({ titulo, detalle, boton, alPresionar }: { titulo: string; detalle: string; boton?: string; alPresionar?: () => void }) {
  return (
    <View style={[e.tarjeta, { alignItems: 'center', paddingVertical: 28 }]}>
      <Svg width={40} height={40} viewBox="0 0 24 24">
        <Path d="M7 10V7a5 5 0 0 1 10 0v3" fill="none" stroke={color.lima} strokeWidth={2.2} />
        <Rect x={4} y={10} width={16} height={11} rx={3} fill={color.lima} />
      </Svg>
      <Text style={[e.seccion, { textAlign: 'center' }]}>{titulo}</Text>
      <Text style={[e.parrafo, { textAlign: 'center' }]}>{detalle}</Text>
      {boton && alPresionar ? <Boton texto={boton} alPresionar={alPresionar} estilo={{ alignSelf: 'stretch' }} /> : null}
    </View>
  );
}

/** Sigue el marcador en vivo del pick (cada 30 segundos mientras se juega). */
export function useEnVivo(pick: Pick): EnVivo | null {
  const [vivo, setVivo] = useState<EnVivo | null>(null);
  useEffect(() => {
    let vigente = true;
    let reloj: ReturnType<typeof setTimeout> | undefined;
    let id: string | undefined;
    const mirar = async () => {
      if (!tocaSeguir(pick, Date.now())) {
        setVivo(null);
        // Si aún no empieza, se vuelve a mirar más tarde.
        if (pick.estado === 'pendiente' && Date.now() < inicioMs(pick)) reloj = setTimeout(mirar, 60_000);
        return;
      }
      const r = await buscarEnVivo(pick, id);
      if (!vigente) return;
      // Un fallo de conexión no borra el marcador: se queda el último.
      if (r || !id) setVivo(r);
      id = r?.id ?? id;
      if (r?.fase !== 'final') reloj = setTimeout(mirar, r?.fase === 'jugando' || (!r && id) ? cadaCuanto(pick) : 60_000);
    };
    mirar();
    return () => {
      vigente = false;
      if (reloj) clearTimeout(reloj);
    };
  }, [pick.id, pick.estado, pick.inicio]);
  return vivo;
}

/** Bloque "EN VIVO · 67'" con el marcador y cómo va el pick. No se muestra si no hay datos. */
export function MarcadorEnVivo({ pick, vivo, tinta, grande = false }: { pick: Pick; vivo: EnVivo | null; tinta?: string; grande?: boolean }) {
  const menos = useMenosMovimiento();
  // Destello verde cuando sube el marcador (gol o punto).
  const destello = useRef(new Animated.Value(0)).current;
  const totalAntes = useRef<number | null>(null);
  const total = vivo ? vivo.marcador.local + vivo.marcador.visita : null;
  useEffect(() => {
    if (total === null) return;
    const antes = totalAntes.current;
    totalAntes.current = total;
    if (antes === null || total <= antes || menos) return;
    destello.setValue(1);
    Animated.timing(destello, { toValue: 0, duration: 1600, useNativeDriver: false }).start();
  }, [total, menos]);
  if (!vivo || vivo.fase === 'antes') return null;
  const avance = comoVa(pick, vivo.marcador, vivo.fase);
  const texto = tinta ?? color.texto;
  const rojo = tinta ?? color.fallo;
  const verde = tinta ?? color.lima;
  const s = siglasDe(pick);
  const [l, v] = equipos(pick.partido);
  return (
    <View style={{ gap: 8, padding: 12, borderRadius: 12, backgroundColor: tinta ? 'rgba(15,23,34,0.08)' : color.suave }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        {vivo.fase === 'jugando' && <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: rojo }} />}
        <Text style={{ fontFamily: fuente.negrita, fontSize: 12, color: vivo.fase === 'jugando' ? rojo : texto }} accessibilityLiveRegion="polite">
          {vivo.fase === 'jugando' ? `EN VIVO · ${vivo.reloj}` : `${vivo.reloj.toUpperCase()}${pick.estado === 'pendiente' ? ' · falta confirmar el resultado' : ''}`}
        </Text>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12 }} accessible accessibilityLabel={`${l} ${vivo.marcador.local}, ${v} ${vivo.marcador.visita}`}>
        <Iniciales texto={s.local} lado="local" tamano={grande ? 48 : 34} />
        <Animated.View style={{ borderRadius: 10, paddingHorizontal: 10, backgroundColor: destello.interpolate({ inputRange: [0, 1], outputRange: ['rgba(198,242,78,0)', 'rgba(198,242,78,0.35)'] }) }}>
          <Text style={{ fontFamily: fuente.titulo, fontSize: grande ? 44 : 28, color: texto }}>
            {vivo.marcador.local} - {vivo.marcador.visita}
          </Text>
        </Animated.View>
        <Iniciales texto={s.visita} lado="visita" tamano={grande ? 48 : 34} />
      </View>
      {avance && (
        <>
          <Text style={{ fontFamily: fuente.negrita, fontSize: 13, color: avance.bien ? verde : texto, textAlign: 'center' }}>{avance.texto}</Text>
          {avance.barra !== undefined && (
            <View style={{ height: 6, borderRadius: 99, backgroundColor: tinta ? 'rgba(15,23,34,0.15)' : color.fondo }}>
              <View style={{ width: `${Math.round(avance.barra * 100)}%`, height: 6, borderRadius: 99, backgroundColor: verde }} />
            </View>
          )}
        </>
      )}
    </View>
  );
}

/** "Próximos picks en 05 : 23 : 10", hasta las 00:00 de Ecuador. */
export function CuentaRegresiva() {
  const [ahora, setAhora] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setAhora(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const [h, m, s] = faltaParaMedianoche(ahora);
  const caja = (n: number, texto: string) => (
    <View style={{ flex: 1, backgroundColor: color.suave, borderRadius: 12, paddingVertical: 10, alignItems: 'center' }}>
      <Text style={{ fontFamily: fuente.titulo, fontSize: 26, color: color.texto, fontVariant: ['tabular-nums'] }}>{String(n).padStart(2, '0')}</Text>
      <Text style={[e.nota, { fontSize: 11 }]}>{texto}</Text>
    </View>
  );
  return (
    <View style={e.tarjeta} accessible accessibilityLabel={`Próximos picks en ${h} horas y ${m} minutos`}>
      <Text style={e.seccion}>Próximos picks en</Text>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {caja(h, 'horas')}
        {caja(m, 'min')}
        {caja(s, 'seg')}
      </View>
      <Text style={e.nota}>Se publican cada día a las 00:00.</Text>
    </View>
  );
}

/** Juego responsable: va en Premium, Cuenta y Compartir. */
export function JuegoResponsable() {
  return (
    <View style={e.tarjeta}>
      <Text style={e.seccion} accessibilityRole="header">Juego responsable</Text>
      <Text style={e.parrafo}>Veredicto da análisis informativos, no garantías. Ningún pick es seguro.</Text>
      <Text style={e.parrafo}>
        • Pon un límite de dinero y de tiempo, y respétalo.{'\n'}• No intentes recuperar lo perdido.{'\n'}• Si deja de ser diversión, para y busca ayuda.
      </Text>
      <Text style={[e.nota, { color: color.texto }]}>Solo para mayores de 18 años.</Text>
      <EnlacePrivacidad />
    </View>
  );
}

/** "Política de privacidad": en la web abre /privacidad; en Android, la misma página en el navegador. */
export function EnlacePrivacidad() {
  const url = Platform.OS === 'web' ? '/privacidad' : 'https://veredicto.web.app/privacidad';
  return (
    <Pressable accessibilityRole="link" onPress={() => Linking.openURL(url)} hitSlop={8} style={{ alignSelf: 'flex-start', minHeight: 32, justifyContent: 'center' }}>
      <Text style={[e.nota, { textDecorationLine: 'underline' }]}>Política de privacidad</Text>
    </Pressable>
  );
}

function Visto({ texto }: { texto: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <Svg width={18} height={18} viewBox="0 0 24 24">
        <Path d="M5 12l5 5L20 7" fill="none" stroke={color.lima} strokeWidth={3} />
      </Svg>
      <Text style={{ fontFamily: fuente.texto, fontSize: 15, lineHeight: 21, color: color.texto, flex: 1 }}>{texto}</Text>
    </View>
  );
}

/** Qué trae cada plan. Los precios son informativos: Premium se activa por privado. */
/** Gratis y Premium. En Android, "compra" trae los planes de Google Play y el botón para suscribirse. */
export function Planes({ compra }: { compra?: React.ReactNode }) {
  return (
    <>
      <View style={e.tarjeta}>
        <Text style={{ fontFamily: fuente.negrita, fontSize: 18, color: color.texto }}>Gratis</Text>
        {compra ? (
          <>
            <Visto texto="Picks gratis cada día" />
            <Visto texto="1 pick extra al día viendo un video" />
            <Visto texto="Historial completo" />
          </>
        ) : (
          <>
            <Visto texto="Picks gratis cada día" />
            <Visto texto="Detalle de cada pick" />
            <Visto texto="Historial y rendimiento completos" />
          </>
        )}
      </View>
      <View style={[e.tarjeta, e.tarjetaDestacada]}>
        <Text style={{ fontFamily: fuente.negrita, fontSize: 18, color: color.lima }}>Premium</Text>
        <Visto texto="Hasta 4 picks más al día" />
        <Visto texto="El más probable del día, destacado" />
        <Visto texto="El mismo análisis en cada pick" />
        {compra ? (
          <>
            <Visto texto="Sin anuncios" />
            {compra}
          </>
        ) : (
          <>
            <Text style={{ fontFamily: fuente.negrita, fontSize: 22, lineHeight: 30, color: color.texto, marginTop: 4 }}>11.99 USD al mes</Text>
            <Text style={e.nota}>o 24.99 USD cada 3 meses · 69.99 USD al año</Text>
          </>
        )}
      </View>
      <Text style={e.nota}>Premium da más picks, no garantiza ganancias. Solo mayores de 18 años.</Text>
    </>
  );
}
