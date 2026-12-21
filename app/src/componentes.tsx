import { Pressable, Text, View, type ViewStyle } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { color, e, fuente } from './tema';
import type { Estado, Pick } from './logica/picks';
import { cuotaBajoMinima } from './logica/picks';
import { horaDe } from './logica/fechas';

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

const DEPORTE = { futbol: 'FÚTBOL', basquet: 'BÁSQUET', hockey: 'HOCKEY' } as const;

/** Tarjeta de un pick gratis en la pantalla Hoy. */
export function TarjetaPick({ pick, alVerPorQue }: { pick: Pick; alVerPorQue: () => void }) {
  return (
    <View style={[e.tarjeta, e.tarjetaDestacada]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text style={[e.etiqueta, { flex: 1 }]}>
          {DEPORTE[pick.deporte]} · {pick.competicion} · {horaDe(pick.inicio)} · GRATIS
        </Text>
        {pick.estado !== 'pendiente' && <EtiquetaEstado estado={pick.estado} />}
      </View>
      <Text style={e.partido}>{pick.partido}</Text>
      <Text style={e.pick}>{pick.pick}</Text>
      <View style={e.fila}>
        <Cifra valor={`${pick.probabilidad}%`} texto="Probabilidad" destacada />
        <Cifra valor={pick.cuotaVista.toFixed(2)} texto="Cuota vista" />
        <Cifra valor={pick.cuotaMinima.toFixed(2)} texto="Cuota mínima" />
      </View>
      <AvisoCuota pick={pick} />
      <Boton texto="Ver por qué" alPresionar={alVerPorQue} />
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
