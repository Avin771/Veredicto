import { Text, View } from 'react-native';
import { AvisoCuota, Boton, Cifra, EtiquetaEstado, MarcaDeAgua, MarcadorEnVivo, ResumenCerrado, estaCerrado, useEnVivo } from './componentes';
import { pickDeSeleccion } from './logica/combinada';
import { comoSeDecidio } from './logica/decision';
import { horaDe } from './logica/fechas';
import type { Pick } from './logica/picks';
import { color, e, fuente } from './tema';

/** Un pick de la combinada: liga, hora, partido y cómo va o cómo terminó. */
function Seleccion({ pick }: { pick: Pick }) {
  const vivo = useEnVivo(pick);
  const cerrado = estaCerrado(pick);
  const tinta = pick.estado === 'acertado' ? color.lima : color.fallo;
  const m = pick.marcador;
  return (
    <View style={{ gap: 4, padding: 12, borderRadius: 12, backgroundColor: color.suave }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text style={[e.etiqueta, { flex: 1 }]}>{pick.competicion} · {horaDe(pick.inicio)}</Text>
        {pick.estado !== 'pendiente' ? <EtiquetaEstado estado={pick.estado} /> : pick.cuotaVista > 0 ? <Text style={e.nota}>Cuota {pick.cuotaVista.toFixed(2)}</Text> : null}
      </View>
      <Text style={{ fontFamily: fuente.negrita, fontSize: 17, lineHeight: 24, color: color.texto }}>{pick.pick}</Text>
      <Text style={[e.nota, { fontSize: 13 }]}>{pick.partido}{cerrado && m ? ` · ${m.local}-${m.visita}` : ''}</Text>
      {cerrado ? (comoSeDecidio(pick) ? <Text style={[e.nota, { color: tinta }]}>{comoSeDecidio(pick)}</Text> : null) : <MarcadorEnVivo pick={pick} vivo={vivo} />}
    </View>
  );
}

/** Los picks de la combinada, uno debajo del otro, y la regla: tienen que cumplirse todos. */
export function Selecciones({ pick }: { pick: Pick }) {
  return (
    <View style={{ gap: 8 }}>
      {pick.combinada!.selecciones.map((_, k) => <Seleccion key={k} pick={pickDeSeleccion(pick, k)} />)}
      <Text style={[e.nota, { textAlign: 'center' }]}>{pick.combinada!.nota}</Text>
    </View>
  );
}

/** Tarjeta de la combinada. No lleva probabilidad: no se publica una para el conjunto. */
export function TarjetaCombinada({ pick: p, alVerPorQue, marca }: { pick: Pick; alVerPorQue: () => void; marca?: string }) {
  return (
    <View style={[e.tarjeta, e.tarjetaDestacada]}>
      {marca ? <MarcaDeAgua texto={marca} /> : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text style={{ flex: 1, fontFamily: fuente.titulo, fontSize: 20, lineHeight: 26, color: color.lima }}>{p.combinada!.titulo}</Text>
        {p.estado === 'anulado' && <EtiquetaEstado estado={p.estado} />}
      </View>
      {estaCerrado(p) && <ResumenCerrado pick={p} />}
      <Selecciones pick={p} />
      {!estaCerrado(p) && (
        <>
          <View style={e.fila}>
            <Cifra valor={p.cuotaVista.toFixed(2)} texto="Cuota vista" />
            <Cifra valor={p.cuotaMinima.toFixed(2)} texto="Cuota mínima" />
          </View>
          <AvisoCuota pick={p} />
        </>
      )}
      <Boton texto={estaCerrado(p) ? 'Ver resumen' : 'Ver por qué'} alPresionar={alVerPorQue} contorno={estaCerrado(p)} />
    </View>
  );
}
