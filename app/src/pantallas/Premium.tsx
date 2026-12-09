import { Pressable, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { AvisoCuota, EtiquetaEstado, SinPick } from '../componentes';
import { horaDe } from '../logica/fechas';
import { premiumDeHoy, type ArchivoPicks, type Pick } from '../logica/picks';
import { color, e, fuente } from '../tema';

export function Premium({ archivo, hoy, alVerPick }: { archivo: ArchivoPicks; hoy: string; alVerPick: (p: Pick) => void }) {
  if (!archivo.premiumDesbloqueado) {
    return (
      <>
        <Text style={e.h1} accessibilityRole="header">Premium</Text>
        <SinPick texto="Todavía no disponible" detalle="Premium llegará en la versión final." />
      </>
    );
  }

  // Vienen ordenados del más probable al menos probable.
  const picks = premiumDeHoy(archivo.picks, hoy);
  return (
    <>
      <Text style={e.h1} accessibilityRole="header">Premium</Text>
      <Text style={e.sub}>Versión de prueba: desbloqueado.</Text>
      {picks.length === 0 ? (
        <SinPick texto="Hoy no hay picks Premium" detalle="Los próximos aparecen desde las 00:00." />
      ) : (
        // El primero es siempre el de mayor probabilidad del día: se elige con los datos, nunca a mano.
        picks.map((p, i) => <TarjetaPremium key={p.id} pick={p} destacada={i === 0} alPresionar={() => alVerPick(p)} />)
      )}
    </>
  );
}

function TarjetaPremium({ pick: p, destacada, alPresionar }: { pick: Pick; destacada: boolean; alPresionar: () => void }) {
  const tinta = destacada ? color.sobreLima : color.texto;
  const suave = destacada ? color.sobreLima : color.secundario;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint="Abre el detalle del pick"
      onPress={alPresionar}
      style={({ pressed }) => [
        e.tarjeta,
        destacada && {
          backgroundColor: color.lima,
          borderColor: color.lima,
          gap: 7,
          paddingVertical: 14,
          boxShadow: '0 0 28px rgba(198,242,78,0.45)',
        },
        pressed && e.presionado,
      ]}
    >
      {destacada && (
        <View style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: color.fondo, borderRadius: 999, paddingVertical: 5, paddingHorizontal: 12 }}>
          <Svg width={12} height={12} viewBox="0 0 24 24">
            <Path d="M12 2l3 7 7 .6-5.3 4.6L18.3 21 12 17.3 5.7 21l1.6-6.8L2 9.6 9 9z" fill={color.lima} />
          </Svg>
          <Text style={{ fontFamily: fuente.negrita, fontSize: 12, color: color.lima }}>EL MÁS PROBABLE DEL DÍA</Text>
        </View>
      )}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text style={[e.etiqueta, { flex: 1, color: destacada ? color.sobreLima : color.lima }]}>{p.competicion} · {horaDe(p.inicio)}</Text>
        {p.estado !== 'pendiente' && <EtiquetaEstado estado={p.estado} />}
      </View>
      <Text style={{ fontFamily: fuente.negrita, fontSize: destacada ? 22 : 19, lineHeight: destacada ? 30 : 27, color: tinta }}>{p.pick}</Text>
      <Text style={[e.nota, { fontSize: 13, color: suave }]}>{p.partido}</Text>
      <Text style={[e.nota, { fontSize: 13, color: tinta, fontFamily: destacada ? fuente.media : fuente.texto }]}>
        <Text style={{ fontFamily: fuente.titulo, fontSize: destacada ? 20 : 13, color: destacada ? color.sobreLima : color.lima }}>{p.probabilidad}%</Text>
        {` · cuota vista ${p.cuotaVista.toFixed(2)} · mínima ${p.cuotaMinima.toFixed(2)}`}
      </Text>
      <AvisoCuota pick={p} tinta={tinta} />
      <Text style={[e.nota, { fontSize: 13, color: suave }]}>{p.porQue[0]}</Text>
      <Text style={[e.etiqueta, { fontSize: 13, color: destacada ? color.sobreLima : color.lima, textDecorationLine: destacada ? 'underline' : 'none' }]}>
        Ver por qué completo
      </Text>
    </Pressable>
  );
}
