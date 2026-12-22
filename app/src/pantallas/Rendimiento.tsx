import { useState } from 'react';
import { Text, View } from 'react-native';
import Svg, { Circle, Polygon, Polyline } from 'react-native-svg';
import { acumulado, casillasDelMes, porDia, porMercado, tonoDelDia, type Dia, type Tono } from '../logica/rendimiento';
import type { Pick } from '../logica/picks';
import { color, e, fuente } from '../tema';

const AMARILLO = '#F2C94C';
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const TONO: Record<Tono, { fondo: string; letra: string }> = {
  alto: { fondo: color.lima, letra: color.fondo },
  medio: { fondo: AMARILLO, letra: color.fondo },
  bajo: { fondo: color.fallo, letra: color.fondo },
  enJuego: { fondo: color.casilla, letra: color.lima },
  vacio: { fondo: color.casilla, letra: '#4E5D70' },
};

interface Props {
  lista: Pick[]; // los picks del Historial
  hoy: string;
  desde: string | null; // "10 dic"
  diasConOcultos: (dia: string) => boolean;
}

/** Rendimiento: acierto total, aciertos acumulados, calendario del mes y acierto por mercado. */
export function Rendimiento({ lista, hoy, desde, diasConOcultos }: Props) {
  const hastaHoy = lista.filter((p) => p.inicio.slice(0, 10) <= hoy);
  const dias = porDia(hastaHoy);
  const acertados = dias.reduce((s, d) => s + d.acertados, 0);
  const fallados = dias.reduce((s, d) => s + d.fallados, 0);
  const cerrados = acertados + fallados;
  const mercados = porMercado(hastaHoy);

  return (
    <>
      <View style={e.tarjeta}>
        <View style={e.fila}>
          <Grande valor={cerrados ? `${Math.round((acertados / cerrados) * 100)}%` : '—'} texto="Acierto" tinta={color.lima} />
          <Grande valor={String(acertados)} texto="Acertados" />
          <Grande valor={String(fallados)} texto="Fallados" tinta={color.fallo} />
        </View>
        <View style={{ alignSelf: 'flex-start', backgroundColor: 'rgba(198,242,78,0.12)', borderRadius: 999, paddingVertical: 6, paddingHorizontal: 12 }}>
          <Text style={{ fontFamily: fuente.negrita, fontSize: 13, color: color.lima }}>
            {cerrados} {cerrados === 1 ? 'pick terminado' : 'picks terminados'}{desde ? ` desde el ${desde}` : ''}
          </Text>
        </View>
      </View>

      <Curva dias={dias} />
      <Calendario dias={dias} hoy={hoy} diasConOcultos={diasConOcultos} />

      {mercados.length > 0 && (
        <View style={e.tarjeta}>
          <Text style={e.seccion}>Por mercado</Text>
          {mercados.map((m) => {
            const pct = Math.round((m.acertados / m.cerrados) * 100);
            return (
              <View key={m.nombre} style={{ gap: 5 }} accessible accessibilityLabel={`${m.nombre}: ${pct}%, ${m.acertados} de ${m.cerrados}`}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text style={[e.parrafo, { color: color.texto, fontSize: 13 }]}>{m.nombre}</Text>
                  <Text style={[e.parrafo, { fontSize: 13 }]}>{pct}% · {m.acertados} de {m.cerrados}</Text>
                </View>
                <View style={{ height: 8, borderRadius: 99, backgroundColor: color.suave }}>
                  <View style={{ width: `${pct}%`, height: 8, borderRadius: 99, backgroundColor: color.lima }} />
                </View>
              </View>
            );
          })}
        </View>
      )}
    </>
  );
}

function Grande({ valor, texto, tinta = color.texto }: { valor: string; texto: string; tinta?: string }) {
  return (
    <View style={{ flex: 1, gap: 2 }}>
      <Text style={{ fontFamily: fuente.titulo, fontSize: 26, color: tinta }}>{valor}</Text>
      <Text style={e.nota}>{texto}</Text>
    </View>
  );
}

/** Línea de aciertos acumulados, un punto por día con picks terminados. */
function Curva({ dias }: { dias: Dia[] }) {
  const [ancho, setAncho] = useState(0);
  const puntos = acumulado(dias);
  if (puntos.length < 2) return null;
  const alto = 120;
  const max = puntos[puntos.length - 1].total || 1;
  const x = (i: number) => 4 + (i * (ancho - 8)) / (puntos.length - 1);
  const y = (t: number) => alto - 8 - (t / max) * (alto - 18);
  const linea = puntos.map((p, i) => `${x(i).toFixed(1)},${y(p.total).toFixed(1)}`).join(' ');
  // Etiquetas: todas si caben, si no una de cada N.
  const cada = Math.max(1, Math.ceil(puntos.length / 10));
  return (
    <View style={e.tarjeta}>
      <Text style={e.seccion}>Aciertos acumulados</Text>
      <View
        onLayout={(ev) => setAncho(ev.nativeEvent.layout.width)}
        style={{ height: alto }}
        accessible
        accessibilityLabel={`Aciertos acumulados: ${max} en ${puntos.length} días`}
      >
        {ancho > 0 && (
          <Svg width={ancho} height={alto}>
            <Polygon points={`${x(0)},${alto} ${linea} ${x(puntos.length - 1)},${alto}`} fill={color.lima} fillOpacity={0.12} />
            <Polyline points={linea} fill="none" stroke={color.lima} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" />
            {puntos.map((p, i) => (
              <Circle key={p.dia} cx={x(i)} cy={y(p.total)} r={3.5} fill={color.lima} />
            ))}
          </Svg>
        )}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        {puntos.map((p, i) =>
          i % cada === 0 || i === puntos.length - 1 ? (
            <Text key={p.dia} style={{ fontFamily: fuente.texto, fontSize: 10, color: color.secundario }}>{Number(p.dia.slice(8))}</Text>
          ) : null,
        )}
      </View>
    </View>
  );
}

/** Calendario del mes de hoy: cada día con su color y "aciertos/terminados". */
function Calendario({ dias, hoy, diasConOcultos }: { dias: Dia[]; hoy: string; diasConOcultos: (dia: string) => boolean }) {
  const mes = hoy.slice(0, 7);
  const casillas = casillasDelMes(mes);
  const porFecha = new Map(dias.map((d) => [d.dia, d]));
  const filas: (string | null)[][] = [];
  for (let i = 0; i < casillas.length; i += 7) filas.push(casillas.slice(i, i + 7));
  while (filas[filas.length - 1].length < 7) filas[filas.length - 1].push(null);
  const nombreMes = MESES[Number(mes.slice(5)) - 1];

  return (
    <View style={e.tarjeta}>
      <Text style={e.seccion}>{nombreMes[0].toUpperCase() + nombreMes.slice(1)}</Text>
      <View style={{ gap: 5 }}>
        <View style={{ flexDirection: 'row', gap: 5 }}>
          {['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((d, i) => (
            <Text key={i} style={{ flex: 1, textAlign: 'center', fontFamily: fuente.texto, fontSize: 11, color: color.secundario }}>{d}</Text>
          ))}
        </View>
        {filas.map((fila, i) => (
          <View key={i} style={{ flexDirection: 'row', gap: 5 }}>
            {fila.map((dia, j) => {
              if (!dia) return <View key={j} style={{ flex: 1 }} />;
              const d = porFecha.get(dia);
              const tono = tonoDelDia(d);
              const t = TONO[tono];
              const cerrados = d ? d.acertados + d.fallados : 0;
              const pasado = dia < hoy;
              const texto =
                d && cerrados > 0 ? (diasConOcultos(dia) ? `${d.acertados} ✓` : `${d.acertados}/${cerrados}`) : tono === 'enJuego' ? 'en juego' : pasado && dia >= (dias[0]?.dia ?? hoy) ? 'sin picks' : '';
              return (
                <View
                  key={j}
                  accessible
                  accessibilityLabel={`${Number(dia.slice(8))} de ${nombreMes}${texto ? `: ${texto.replace('/', ' de ').replace('✓', 'aciertos')}` : ''}`}
                  style={{
                    flex: 1,
                    height: 38,
                    borderRadius: 8,
                    backgroundColor: t.fondo,
                    borderWidth: tono === 'enJuego' ? 1 : texto === 'sin picks' ? 1 : 0,
                    borderColor: tono === 'enJuego' ? color.lima : color.borde,
                    borderStyle: tono === 'enJuego' ? 'dashed' : 'solid',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Text style={{ fontFamily: d ? fuente.negrita : fuente.texto, fontSize: 12, lineHeight: 14, color: texto === 'sin picks' ? '#8796AA' : t.letra }}>
                    {Number(dia.slice(8))}
                  </Text>
                  {texto ? (
                    <Text style={{ fontFamily: fuente.negrita, fontSize: texto.length > 5 ? 7 : 9, lineHeight: 11, color: texto === 'sin picks' ? '#8796AA' : t.letra }}>{texto}</Text>
                  ) : null}
                </View>
              );
            })}
          </View>
        ))}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 6 }}>
        {[
          ['●', color.lima, '80% o más'],
          ['●', AMARILLO, '50–79%'],
          ['●', color.fallo, 'menos de 50%'],
          ['◌', color.lima, 'en juego'],
        ].map(([s, c, t]) => (
          <Text key={t} style={e.nota}>
            <Text style={{ color: c }}>{s}</Text> {t}
          </Text>
        ))}
      </View>
    </View>
  );
}
