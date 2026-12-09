import { Pressable, Text, View } from 'react-native';
import { AvisoCuota, Cifra, EtiquetaEstado } from '../componentes';
import { horaDe } from '../logica/fechas';
import type { Pick } from '../logica/picks';
import { color, e } from '../tema';

export function Detalle({ pick, alVolver }: { pick: Pick; alVolver: () => void }) {
  const datos = [pick.partido, pick.competicion, horaDe(pick.inicio), pick.lugar]
    .filter(Boolean)
    .join(' · ');
  // Junto a nuestra estimación: lo esperado (córners, puntos…) o, si no hay, lo que dice el mercado.
  const segunda = pick.esperado
    ? { valor: pick.esperado.valor, texto: pick.esperado.texto }
    : pick.probabilidadMercado !== undefined
      ? { valor: `${pick.probabilidadMercado}%`, texto: 'Lo que dice el mercado' }
      : null;

  return (
    <>
      <Pressable accessibilityRole="button" onPress={alVolver} hitSlop={12} style={{ alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' }}>
        <Text style={[e.seccion, { color: color.lima, fontSize: 14 }]}>Volver</Text>
      </Pressable>
      <Text style={e.h1} accessibilityRole="header">{pick.pick}</Text>
      <Text style={e.sub}>{datos}</Text>

      {pick.estado !== 'pendiente' && (
        <View style={[e.tarjeta, { flexDirection: 'row', alignItems: 'center' }]}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={e.seccion}>Resultado</Text>
            {pick.resultado ? <Text style={e.parrafo}>{pick.resultado}</Text> : null}
            {pick.estado === 'anulado' ? <Text style={e.nota}>No cuenta ni como acierto ni como fallo.</Text> : null}
          </View>
          <EtiquetaEstado estado={pick.estado} />
        </View>
      )}

      <View style={e.tarjeta}>
        <View style={e.fila}>
          <Cifra valor={`${pick.probabilidad}%`} texto="Nuestra estimación" destacada />
          {segunda ? <Cifra valor={segunda.valor} texto={segunda.texto} /> : <View style={{ flex: 1 }} />}
        </View>
      </View>

      <View style={e.tarjeta}>
        <Text style={e.seccion}>Por qué</Text>
        {pick.porQue.map((t, i) => (
          <Text key={i} style={e.parrafo}>{t}</Text>
        ))}
      </View>

      {pick.aTenerEnCuenta.length > 0 && (
        <View style={e.tarjeta}>
          <Text style={e.seccion}>A tener en cuenta</Text>
          {pick.aTenerEnCuenta.map((t, i) => (
            <Text key={i} style={e.parrafo}>{t}</Text>
          ))}
        </View>
      )}

      <View style={e.tarjeta}>
        <Text style={e.seccion}>Cuota mínima {pick.cuotaMinima.toFixed(2)}</Text>
        <Text style={e.parrafo}>
          Si tu casa paga menos, no lo tomes. No incluye impuestos de la casa.
        </Text>
        <AvisoCuota pick={pick} />
      </View>

      <Text style={e.nota}>Ningún pick está garantizado. Solo mayores de 18 años.</Text>
    </>
  );
}
