import { Pressable, Text, View } from 'react-native';
import { Cifra, EtiquetaEstado, SinPick } from '../componentes';
import { nombreDia } from '../logica/fechas';
import { historialPorDia, picksDelHistorial, resumen, type ArchivoPicks, type Pick } from '../logica/picks';
import { color, e, fuente } from '../tema';

/** " · 3 de 6": acertados de los terminados ese día. Si ese día tiene picks ocultos, solo " · 5 aciertos". */
function marcadorDelDia(picks: Pick[], hayOcultos: boolean): string {
  const acertados = picks.filter((p) => p.estado === 'acertado').length;
  const terminados = acertados + picks.filter((p) => p.estado === 'fallado').length;
  if (hayOcultos) return acertados > 0 ? ` · ${acertados} ${acertados === 1 ? 'acierto' : 'aciertos'}` : '';
  return terminados > 0 ? ` · ${acertados} de ${terminados}` : '';
}

export function Historial({ archivo, hoy, alVerPick }: { archivo: ArchivoPicks; hoy: string; alVerPick: (p: Pick) => void }) {
  // Solo desde historialDesde: los días anteriores siguen guardados en el archivo, pero no se muestran.
  const lista = picksDelHistorial(archivo);
  const r = resumen(lista, hoy);
  const dias = historialPorDia(lista, hoy);
  const desde = archivo.historialDesde ? nombreDia(archivo.historialDesde).split(' ').slice(1).join(' ') : null;
  const cerrados = r.acertados + r.fallados;

  return (
    <>
      <Text style={e.h1} accessibilityRole="header">Historial</Text>
      <Text style={e.sub}>
        {desde ? `Registro de picks desde el ${desde}, aciertos y fallos.` : 'Todos los picks quedan registrados, aciertos y fallos.'}
      </Text>

      <View style={e.tarjeta}>
        <View style={e.fila}>
          <Cifra valor={String(r.acertados)} texto="Acertados" />
          <Cifra valor={String(r.fallados)} texto="Fallados" />
          <Cifra valor={String(r.pendientes)} texto="Pendientes" destacada />
        </View>
        {r.porcentaje !== null && (
          <Text style={e.nota}>
            Acierto: {r.porcentaje}% ({r.acertados} de {cerrados} {cerrados === 1 ? 'terminado' : 'terminados'}).
            {r.anulados > 0 ? ` ${r.anulados} ${r.anulados === 1 ? 'anulado no cuenta' : 'anulados no cuentan'}.` : ''}
          </Text>
        )}
      </View>

      {dias.length === 0 ? (
        <SinPick texto="Todavía no hay picks" detalle="Aquí irán quedando todos, los acertados y los fallados." />
      ) : (
        dias.map(({ dia, picks }) => (
          <View key={dia}>
            <Text style={{ fontFamily: fuente.negrita, fontSize: 13, color: color.texto, marginBottom: 2 }}>
              {nombreDia(dia)}{marcadorDelDia(picks, archivo.picks.some((p) => p.ocultoEnHistorial && p.inicio.startsWith(dia)))}
            </Text>
            {picks.map((p) => (
              <Pressable
                key={p.id}
                accessibilityRole="button"
                onPress={() => alVerPick(p)}
                style={({ pressed }) => [
                  { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: color.borde },
                  pressed && e.presionado,
                ]}
              >
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={{ fontFamily: fuente.negrita, fontSize: 15, color: color.texto }}>{p.pick}</Text>
                  <Text style={e.nota}>
                    {p.partido} · {p.probabilidad}%{p.tipo === 'premium' ? ' · Premium' : ''}
                  </Text>
                  {p.resultado ? <Text style={[e.nota, { color: color.texto }]}>{p.resultado}</Text> : null}
                </View>
                <EtiquetaEstado estado={p.estado} />
              </Pressable>
            ))}
          </View>
        ))
      )}
    </>
  );
}
