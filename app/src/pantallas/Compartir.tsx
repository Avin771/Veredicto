import { useRef, useState, type ComponentRef } from 'react';
import { Pressable, Text, View } from 'react-native';
import Svg, { Polyline } from 'react-native-svg';
import { Boton, JuegoResponsable } from '../componentes';
import { compartirTarjeta, conImagen, guardarTarjeta, sePuedeGuardar } from '../compartir';
import { PIE, type TarjetaDia } from '../logica/compartir';
import { color, e, fuente } from '../tema';

/** Compartir el día: vista previa de la imagen, botones y juego responsable. */
export function Compartir({ tarjeta, alVolver }: { tarjeta: TarjetaDia; alVolver: () => void }) {
  const [aviso, setAviso] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const vista = useRef<ComponentRef<typeof View>>(null);
  const hacer = async (f: typeof compartirTarjeta) => {
    setOcupado(true);
    setAviso(await f(tarjeta, vista.current));
    setOcupado(false);
  };
  return (
    <>
      <Pressable accessibilityRole="button" onPress={alVolver} hitSlop={12} style={{ alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' }}>
        <Text style={[e.seccion, { color: color.lima, fontSize: 14 }]}>Volver</Text>
      </Pressable>
      <Text style={e.h1} accessibilityRole="header">Compartir</Text>
      <Text style={e.sub}>Tu día en una imagen para WhatsApp o Instagram.</Text>

      <View ref={vista} collapsable={false} style={{ backgroundColor: color.tarjeta, borderColor: color.borde, borderWidth: 1, borderRadius: 20, padding: 18, gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View style={{ width: 26, height: 26, borderRadius: 7, backgroundColor: color.lima, alignItems: 'center', justifyContent: 'center' }}>
            <Svg width={16} height={16} viewBox="0 0 96 96">
              <Polyline points="24,30 46,68 74,26" fill="none" stroke={color.fondo} strokeWidth={12} strokeLinecap="round" strokeLinejoin="round" />
            </Svg>
          </View>
          <Text style={{ fontFamily: fuente.titulo, fontSize: 16, color: color.texto }}>Veredicto</Text>
          <Text style={[e.nota, { marginLeft: 'auto' }]}>{tarjeta.fecha}</Text>
        </View>
        <Text style={{ fontFamily: fuente.titulo, fontSize: 44, lineHeight: 50, color: color.lima }}>{tarjeta.titular}</Text>
        {tarjeta.lineas.map((l, i) => (
          <View key={i} style={{ flexDirection: 'row', gap: 8 }}>
            <Text style={{ fontFamily: fuente.negrita, fontSize: 13, color: l.acerto ? color.lima : color.fallo }}>{l.acerto ? '✓' : '✗'}</Text>
            <Text style={{ fontFamily: fuente.texto, fontSize: 13, lineHeight: 18, color: color.texto, flex: 1 }} numberOfLines={2}>{l.texto}</Text>
          </View>
        ))}
        <Text style={[e.nota, { fontSize: 11 }]}>{PIE}</Text>
      </View>

      <View style={e.fila}>
        <View style={{ flex: 1 }}>
          <Boton texto={ocupado ? 'Preparando…' : conImagen ? 'Compartir imagen' : 'Compartir'} alPresionar={() => !ocupado && hacer(compartirTarjeta)} />
        </View>
        {sePuedeGuardar && (
          <View style={{ flex: 1 }}>
            <Boton texto="Guardar" contorno alPresionar={() => !ocupado && hacer(guardarTarjeta)} />
          </View>
        )}
      </View>
      {aviso ? <Text style={e.nota} accessibilityLiveRegion="polite">{aviso}</Text> : null}

      <JuegoResponsable />
    </>
  );
}
