import { useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { Selecciones } from '../Combinada';
import { AvisoCuota, EtiquetaEstado, Iniciales, MarcaDeAgua, MarcadorEnVivo, MarcadorFinal, Sello, estaCerrado } from '../componentes';
import { comoSeDecidio, cumpleLinea, enPuntos, reglaDe, siglasDe } from '../logica/decision';
import { inicioMs } from '../logica/envivo';
import { horaDe } from '../logica/fechas';
import { equipos, type Pick } from '../logica/picks';
import { color, e, fuente } from '../tema';
import { DatosDelPartido, usePartido } from './Partido';

const SUAVE = color.suave;

/** Detalle de un pick. Antes del partido: el análisis. En juego y al terminar: el partido, con el análisis plegado debajo. */
export function Detalle({ pick, alVolver, marca }: { pick: Pick; alVolver: () => void; marca?: string }) {
  const [verAnalisis, setVerAnalisis] = useState(false);
  const [local, visita] = equipos(pick.partido);
  const c = pick.combinada;
  const encabezado = [pick.local && pick.visita ? `${pick.local} vs ${pick.visita}` : pick.partido, pick.competicion, horaDe(pick.inicio), pick.lugar]
    .filter(Boolean)
    .join(' · ');
  const cerrado = estaCerrado(pick);
  const { cargando, vivo, datos } = usePartido(pick);
  // En juego o terminado: el partido por dentro. Si ESPN no lo tiene, queda el análisis (o el resumen), como siempre.
  const jugando = vivo?.fase === 'jugando';
  const empezo = Boolean(vivo) && vivo!.fase !== 'antes' && !vivo!.suspendido;
  const enPartido = cerrado || (pick.estado === 'pendiente' && empezo);
  const esperando = cargando && pick.estado === 'pendiente' && Date.now() >= inicioMs(pick);

  return (
    <>
      <Pressable accessibilityRole="button" onPress={alVolver} hitSlop={12} style={{ alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' }}>
        <Text style={[e.seccion, { color: color.lima, fontSize: 14 }]}>Volver</Text>
      </Pressable>
      <Text style={e.h1} accessibilityRole="header">{c ? c.titulo : pick.pick}</Text>
      {!c && <Text style={e.sub}>{encabezado}</Text>}

      {enPartido ? (
        <>
          {/* Ya acertado o fallado antes de terminar: el sello va arriba y el partido sigue debajo. */}
          {cerrado && <Resumen pick={pick} enJuego={jugando} />}
          {c && <Selecciones pick={pick} />}
          {(jugando || !cerrado) && (
            <View style={[e.tarjeta, { padding: 6 }]}>
              <MarcadorEnVivo pick={pick} vivo={vivo} grande />
            </View>
          )}
          {vivo && datos && <DatosDelPartido pick={pick} vivo={vivo} datos={datos} />}
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: verAnalisis }}
            onPress={() => setVerAnalisis((v) => !v)}
            hitSlop={8}
            style={({ pressed }) => [{ alignSelf: 'center', minHeight: 44, justifyContent: 'center' }, pressed && e.presionado]}
          >
            <Text style={{ fontFamily: fuente.media, fontSize: 14, color: color.lima, textDecorationLine: 'underline' }}>
              {verAnalisis ? 'Ocultar el análisis previo' : 'Ver el análisis previo'}
            </Text>
          </Pressable>
          {verAnalisis && <Analisis pick={pick} marca={marca} local={local} visita={visita} />}
        </>
      ) : esperando ? (
        <View style={{ paddingVertical: 60, alignItems: 'center' }}>
          <ActivityIndicator color={color.lima} size="large" accessibilityLabel="Cargando el partido" />
        </View>
      ) : (
        <>
          {pick.estado === 'anulado' && (
            <View style={[e.tarjeta, { flexDirection: 'row', alignItems: 'center' }]}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={e.seccion}>Resultado</Text>
                {pick.resultado ? <Text style={e.parrafo}>{pick.resultado}</Text> : null}
                <Text style={e.nota}>No cuenta ni como acierto ni como fallo.</Text>
              </View>
              <EtiquetaEstado estado={pick.estado} />
            </View>
          )}
          {c && <Selecciones pick={pick} />}
          <Analisis pick={pick} marca={marca} local={local} visita={visita} />
        </>
      )}

      <Text style={e.nota}>Confirma la cuota en tu casa de apuestas antes de decidir. Ningún pick está garantizado. Solo mayores de 18 años.</Text>
    </>
  );
}

/** El pick decidido: sello grande, marcador final y cómo se decidió. */
function Resumen({ pick, enJuego }: { pick: Pick; enJuego: boolean }) {
  const frase = comoSeDecidio(pick);
  const tinta = pick.estado === 'acertado' ? color.lima : color.fallo;
  return (
    <View style={[e.tarjeta, { gap: 18, paddingVertical: 24, borderColor: tinta }]}>
      <Sello estado={pick.estado} grande />
      {/* Si el partido sigue, el marcador en vivo va aparte. */}
      {!enJuego && <MarcadorFinal pick={pick} grande />}
      <View style={{ gap: 4 }}>
        <Text style={e.seccion}>Cómo se decidió</Text>
        <Text style={[e.parrafo, { color: frase ? tinta : color.secundario, fontSize: 15 }]}>
          {frase ?? (pick.resultado ? `${pick.resultado} · ${pick.estado === 'acertado' ? 'acertado ✓' : 'fallado ✗'}` : pick.estado === 'acertado' ? 'Acertado ✓' : 'Fallado ✗')}
        </Text>
      </View>
    </View>
  );
}

/** El análisis: anillo de probabilidad, por qué, forma, últimos partidos y a tener en cuenta. */
function Analisis({ pick, marca, local, visita }: { pick: Pick; marca?: string; local: string; visita: string }) {
  return (
    <>
      <View style={[e.tarjeta, { flexDirection: 'row', alignItems: 'center', gap: 20 }]}>
        {!pick.combinada && <Anillo valor={pick.probabilidad} />}
        <View style={{ gap: 12 }}>
          <View style={{ gap: 2 }}>
            <Text style={{ fontFamily: fuente.titulo, fontSize: 26, color: color.texto }}>{pick.cuotaVista.toFixed(2)}</Text>
            <Text style={e.nota}>Cuota vista</Text>
          </View>
          <View style={{ gap: 2 }}>
            <Text style={{ fontFamily: fuente.titulo, fontSize: 26, color: color.texto }}>{pick.cuotaMinima.toFixed(2)}</Text>
            <Text style={e.nota}>Cuota mínima</Text>
          </View>
        </View>
      </View>
      <AvisoCuota pick={pick} />
      {/* Picks antiguos (hasta el 9/12) traían un valor esperado; se sigue mostrando si existe. */}
      {pick.esperado ? <Text style={e.nota}>{pick.esperado.texto}: {pick.esperado.valor}</Text> : null}

      <View style={[e.tarjeta, { gap: 8 }]}>
        {marca ? <MarcaDeAgua texto={marca} /> : null}
        <Text style={e.seccion}>Por qué</Text>
        {pick.porQueVisual
          ? pick.porQueVisual.map((b, i) => (
              <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 12, backgroundColor: SUAVE, borderRadius: 12 }}>
                <View style={{ width: 68, alignItems: 'center' }}>
                  <Text style={{ fontFamily: fuente.titulo, fontSize: 24, lineHeight: 28, color: color.lima }} adjustsFontSizeToFit numberOfLines={1}>
                    {b.numero}
                  </Text>
                  {b.etiqueta ? <Text style={[e.nota, { fontSize: 11, textAlign: 'center' }]}>{b.etiqueta}</Text> : null}
                </View>
                <Text style={[e.parrafo, { flex: 1, color: color.texto }]}>{b.texto}</Text>
              </View>
            ))
          : pick.porQue.map((t, i) => (
              <Text key={i} style={e.parrafo}>{t}</Text>
            ))}
      </View>

      {pick.forma && (pick.forma.local || pick.forma.visita) ? <Forma pick={pick} local={pick.local ?? local} visita={pick.visita ?? visita} /> : null}
      {pick.ultimos ? <Ultimos pick={pick} /> : null}

      {pick.aTenerEnCuenta.length > 0 && (
        <View style={e.tarjeta}>
          <Text style={e.seccion}>A tener en cuenta</Text>
          {pick.aTenerEnCuenta.map((t, i) => (
            <Text key={i} style={e.parrafo}>{t}</Text>
          ))}
        </View>
      )}
    </>
  );
}

/** Anillo de 120 px con el % al centro. */
function Anillo({ valor }: { valor: number }) {
  const r = 46;
  const largo = 2 * Math.PI * r;
  const lleno = (Math.max(0, Math.min(100, valor)) / 100) * largo;
  return (
    <View style={{ width: 120, height: 120 }} accessible accessibilityLabel={`Probabilidad ${valor} por ciento`}>
      <Svg width={120} height={120} viewBox="0 0 120 120" style={{ transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={60} cy={60} r={r} fill="none" stroke={SUAVE} strokeWidth={12} />
        <Circle cx={60} cy={60} r={r} fill="none" stroke={color.lima} strokeWidth={12} strokeLinecap="round" strokeDasharray={`${lleno} ${largo}`} />
      </Svg>
      <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ fontFamily: fuente.titulo, fontSize: 30, color: color.lima }}>{valor}%</Text>
        <Text style={[e.nota, { fontSize: 11 }]}>probabilidad</Text>
      </View>
    </View>
  );
}

const CUADRO = { G: { fondo: color.lima, letra: color.fondo }, E: { fondo: color.borde, letra: color.texto }, P: { fondo: color.fallo, letra: color.fondo } } as const;
const NOMBRE_RESULTADO = { G: 'ganó', E: 'empató', P: 'perdió' } as const;

/** Últimos 5 de cada equipo: G en lima, E en gris, P en rojo. */
function Forma({ pick, local, visita }: { pick: Pick; local: string; visita: string }) {
  const s = siglasDe(pick);
  const fila = (lado: 'local' | 'visita', nombre: string, sigla: string, forma?: string) =>
    forma ? (
      <View
        style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}
        accessible
        accessibilityLabel={`${nombre}: ${forma.split('').map((c) => NOMBRE_RESULTADO[c as 'G' | 'E' | 'P']).join(', ')}`}
      >
        <Iniciales texto={sigla} lado={lado} />
        <Text style={[e.parrafo, { flex: 1, color: color.texto }]} numberOfLines={1}>{nombre}</Text>
        <View style={{ flexDirection: 'row', gap: 4 }}>
          {forma.split('').map((c, i) => {
            const t = CUADRO[c as 'G' | 'E' | 'P'];
            return (
              <View key={i} style={{ width: 26, height: 26, borderRadius: 6, backgroundColor: t.fondo, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ fontFamily: fuente.negrita, fontSize: 12, color: t.letra }}>{c}</Text>
              </View>
            );
          })}
        </View>
      </View>
    ) : null;
  return (
    <View style={[e.tarjeta, { gap: 12 }]}>
      <Text style={e.seccion}>Forma (últimos 5)</Text>
      {fila('local', local, s.local, pick.forma?.local)}
      {fila('visita', visita, s.visita, pick.forma?.visita)}
      <Text style={e.nota}>Del más antiguo al más reciente.</Text>
    </View>
  );
}

/** Últimos partidos: cuántos cumplieron la línea del pick y un círculo por partido. */
function Ultimos({ pick }: { pick: Pick }) {
  const u = pick.ultimos!;
  const regla = reglaDe(pick);
  const marcas = u.goles.map((g) => cumpleLinea(regla, g));
  const sabemos = marcas.every((m) => m !== null);
  const cumplen = marcas.filter(Boolean).length;
  return (
    <View style={[e.tarjeta, { gap: 10 }]}>
      <Text style={e.seccion}>Últimos {u.goles.length} partidos</Text>
      <Text style={[e.parrafo, { color: color.texto, fontSize: 15 }]}>
        {sabemos ? <Text style={{ fontFamily: fuente.negrita, color: color.lima }}>{cumplen} de {u.goles.length} </Text> : null}
        {u.texto}
      </Text>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {u.goles.map((g, i) => {
          const si = marcas[i] === true;
          return (
            <View
              key={i}
              accessible
              accessibilityLabel={`${g} ${enPuntos(pick) ? 'puntos' : 'goles'}${marcas[i] === null ? '' : si ? ', cumple' : ', no cumple'}`}
              style={{ flex: 1, aspectRatio: 1, maxWidth: 52, borderRadius: 999, backgroundColor: si ? color.lima : color.borde, alignItems: 'center', justifyContent: 'center' }}
            >
              <Text style={{ fontFamily: fuente.titulo, fontSize: 18, lineHeight: 20, color: si ? color.fondo : color.texto }}>{g}</Text>
              {marcas[i] !== null ? <Text style={{ fontFamily: fuente.negrita, fontSize: 9, color: si ? color.fondo : color.texto }}>{si ? '✓' : '✗'}</Text> : null}
            </View>
          );
        })}
      </View>
      <Text style={e.nota}>{enPuntos(pick) ? 'Puntos' : 'Goles'} de cada partido{u.de ? ` de ${u.de}` : ''}, del más antiguo al más reciente.</Text>
    </View>
  );
}
