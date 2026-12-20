import { Pressable, Text, View } from 'react-native';
import { AvisoCuota, Cifra, EtiquetaEstado, MarcaDeAgua } from '../componentes';
import { horaDe } from '../logica/fechas';
import type { Pick } from '../logica/picks';
import { color, e } from '../tema';

/** Detalle de un pick (gratis o Premium): estimación, cuotas, por qué y riesgos. */
export function Detalle({ pick, alVolver, marca }: { pick: Pick; alVolver: () => void; marca?: string }) {
  const datos = [pick.partido, pick.competicion, horaDe(pick.inicio), pick.lugar]
    .filter(Boolean)
    .join(' · ');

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
          <Cifra valor={pick.cuotaVista.toFixed(2)} texto="Cuota vista" />
          <Cifra valor={pick.cuotaMinima.toFixed(2)} texto="Cuota mínima" />
        </View>
        {/* Picks antiguos (hasta el 9/12) traían un valor esperado; se sigue mostrando si existe. */}
        {pick.esperado ? <Text style={e.nota}>{pick.esperado.texto}: {pick.esperado.valor}</Text> : null}
        <AvisoCuota pick={pick} />
      </View>

      <View style={e.tarjeta}>
        {marca ? <MarcaDeAgua texto={marca} /> : null}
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

      <Text style={e.nota}>
        Si tu casa paga menos de la cuota mínima, no lo tomes. Ningún pick está garantizado. Solo mayores de 18 años.
      </Text>
    </>
  );
}
