// El partido por dentro: qué pasó, estadísticas y alineaciones. Se ve en vivo y se queda como resumen al terminar.
import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Iniciales } from '../componentes';
import { siglasDe } from '../logica/decision';
import { buscarEnVivo, cadaCuanto, inicioMs, rutaEspn, type EnVivo } from '../logica/envivo';
import { buscarDatos, type DatosPartido, type Jugador, type Suceso } from '../logica/partido';
import type { Pick } from '../logica/picks';
import { color, e, fuente } from '../tema';

const AMARILLO = '#F2C94C';

export interface EstadoPartido {
  /** Aún no contesta ESPN por primera vez. */
  cargando: boolean;
  vivo: EnVivo | null;
  datos: DatosPartido | null;
}

/** Goles, tarjetas y estadísticas pesan más que el marcador: en NHL y NBA se piden cada 20 s (en NHL, al momento si hay gol). */
const CADA_DATOS = 20_000;

/** Sigue el partido mientras la pantalla está abierta: en juego, cada 5 segundos en NHL, NBA y NFL y cada 30 en fútbol. */
export function usePartido(pick: Pick): EstadoPartido {
  const toca = pick.estado !== 'anulado' && rutaEspn(pick) !== null && Date.now() >= inicioMs(pick) - 10 * 60_000;
  const [estado, setEstado] = useState<EstadoPartido>({ cargando: toca, vivo: null, datos: null });
  useEffect(() => {
    if (pick.estado === 'anulado' || !rutaEspn(pick)) return;
    let vigente = true;
    let reloj: ReturnType<typeof setTimeout> | undefined;
    let vivo: EnVivo | null = null;
    let datos: DatosPartido | null = null;
    let pedidos = 0;
    const goles = (x: EnVivo) => `${x.marcador.local}-${x.marcador.visita}`;
    // La lista de goles de ESPN a veces llega un poco después que el marcador: se insiste hasta que coincidan.
    const alDia = (v: EnVivo, d: DatosPartido) => {
      if (pick.deporte === 'basquet') return true; // anotan a cada rato: basta con cada 20 s
      const ultimo = [...d.sucesos].reverse().find((x) => x.marcador)?.marcador;
      return `${ultimo?.local ?? 0}-${ultimo?.visita ?? 0}` === goles(v);
    };
    const mirar = async () => {
      const falta = inicioMs(pick) - 10 * 60_000 - Date.now();
      if (falta > 0) {
        reloj = setTimeout(mirar, Math.min(falta, 60_000));
        return;
      }
      const nuevo = await buscarEnVivo(pick, vivo?.id);
      if (!vigente) return;
      const cambio = Boolean(nuevo && vivo && (nuevo.fase !== vivo.fase || (pick.deporte !== 'basquet' && goles(nuevo) !== goles(vivo))));
      // Si una consulta falla, se queda lo último que se vio.
      vivo = nuevo ?? vivo;
      const pasaron = Date.now() - pedidos;
      let finales = false;
      if (vivo && (!datos || cambio || pasaron >= CADA_DATOS || (pasaron >= 9_000 && !alDia(vivo, datos)))) {
        // El marcador se muestra ya, sin esperar lo demás.
        if (datos) setEstado({ cargando: false, vivo, datos });
        pedidos = Date.now();
        const d = await buscarDatos(pick, vivo);
        if (!vigente) return;
        datos = d ?? datos;
        finales = d !== null && vivo.fase === 'final';
      }
      setEstado({ cargando: false, vivo, datos });
      if (!finales && Date.now() < inicioMs(pick) + 5 * 3600_000) reloj = setTimeout(mirar, vivo?.fase === 'jugando' ? cadaCuanto(pick) : 30_000);
    };
    mirar();
    return () => {
      vigente = false;
      if (reloj) clearTimeout(reloj);
    };
  }, [pick.id, pick.inicio, pick.estado === 'anulado']);
  return estado;
}

export function DatosDelPartido({ pick, vivo, datos }: { pick: Pick; vivo: EnVivo; datos: DatosPartido }) {
  const enJuego = vivo.fase === 'jugando';
  const [verOnces, setVerOnces] = useState(false);
  const s = siglasDe(pick);
  const basquet = pick.deporte === 'basquet';
  // En juego, lo más nuevo arriba; al terminar, en orden. En básquet, solo las últimas canastas y solo en juego.
  const sucesos = basquet ? (enJuego ? datos.sucesos.slice(-8).reverse() : []) : enJuego ? [...datos.sucesos].reverse() : datos.sucesos;
  return (
    <>
      {datos.periodos.length > 0 && <Periodos datos={datos} siglas={s} />}

      {(!basquet || enJuego) && <View style={[e.tarjeta, { gap: 4 }]}>
        <Text style={e.seccion}>{basquet ? 'Últimas canastas' : pick.deporte === 'americano' ? 'Anotaciones' : 'Lo que pasó'}</Text>
        {sucesos.length ? (
          sucesos.map((x, i) => <FilaSuceso key={`${datos.sucesos.length - i}-${x.momento}`} suceso={x} siglas={s} deporte={pick.deporte} primera={i === 0} />)
        ) : (
          <Text style={e.parrafo}>{!enJuego ? 'No hay más datos de este partido.' : basquet ? 'Todavía no hay canastas. Se actualiza solo.' : pick.deporte === 'americano' ? 'Todavía nadie anota. Se actualiza solo.' : 'Todavía no hay goles ni tarjetas. Se actualiza solo.'}</Text>
        )}
      </View>}

      {datos.jugadores && datos.jugadores.local.length > 0 && datos.jugadores.visita.length > 0 && <Jugadores jugadores={datos.jugadores} siglas={s} />}

      {datos.destacados && datos.destacados.length > 0 && (
        <View style={[e.tarjeta, { gap: 14 }]}>
          <Text style={e.seccion}>Jugadores destacados</Text>
          {datos.destacados.map((f) => (
            <View key={f.titulo} style={{ gap: 6 }}>
              <Text style={e.nota}>{f.titulo}</Text>
              {(['local', 'visita'] as const).map((l) => f[l] && (
                <View key={l} accessible accessibilityLabel={`${s[l]}, ${f[l]!.nombre}: ${f[l]!.datos}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <Iniciales texto={s[l]} lado={l} tamano={26} />
                  <Text numberOfLines={1} style={{ flex: 1, fontFamily: fuente.texto, fontSize: 14, lineHeight: 20, color: color.texto }}>{f[l]!.nombre}</Text>
                  <Text style={{ fontFamily: fuente.negrita, fontSize: 13, color: color.lima }}>{f[l]!.datos}</Text>
                </View>
              ))}
            </View>
          ))}
        </View>
      )}

      {datos.estadisticas.length > 0 && (
        <View style={[e.tarjeta, { gap: 14 }]}>
          <Text style={e.seccion}>Estadísticas</Text>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Iniciales texto={s.local} lado="local" />
            <Iniciales texto={s.visita} lado="visita" />
          </View>
          {datos.estadisticas.map((x) => (
            <View key={x.nombre} style={{ gap: 6 }} accessible accessibilityLabel={`${x.nombre}: ${s.local} ${x.local}, ${s.visita} ${x.visita}`}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Text style={{ width: 64, fontFamily: fuente.negrita, fontSize: 15, color: color.texto }}>{x.local}</Text>
                <Text style={[e.nota, { flex: 1, fontSize: 13, textAlign: 'center' }]}>{x.nombre}</Text>
                <Text style={{ width: 64, fontFamily: fuente.negrita, fontSize: 15, color: color.texto, textAlign: 'right' }}>{x.visita}</Text>
              </View>
              <View style={{ flexDirection: 'row', gap: 3, height: 6 }}>
                <View style={{ flex: Math.max(x.parte, 0.02), borderRadius: 99, backgroundColor: color.texto }} />
                <View style={{ flex: Math.max(1 - x.parte, 0.02), borderRadius: 99, backgroundColor: AZUL }} />
              </View>
            </View>
          ))}
        </View>
      )}

      {datos.alineaciones && (
        <View style={e.tarjeta}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: verOnces }}
            onPress={() => setVerOnces((v) => !v)}
            style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', minHeight: 32 }, pressed && e.presionado]}
          >
            <Text style={[e.seccion, { flex: 1 }]}>Alineaciones</Text>
            <Text style={{ fontFamily: fuente.titulo, fontSize: 22, color: color.lima }}>{verOnces ? '−' : '+'}</Text>
          </Pressable>
          {verOnces && (
            <View style={{ flexDirection: 'row', gap: 14 }}>
              {(['local', 'visita'] as const).map((l) => {
                const a = datos.alineaciones![l];
                return (
                  <View key={l} style={{ flex: 1, gap: 6 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 2 }}>
                      <Iniciales texto={s[l]} lado={l} />
                      {a.formacion ? <Text style={e.nota}>{a.formacion}</Text> : null}
                    </View>
                    {a.titulares.map((j) => (
                      <View key={`${j.numero}${j.nombre}`} style={{ flexDirection: 'row', gap: 6 }}>
                        <Text style={{ width: 22, fontFamily: fuente.negrita, fontSize: 13, lineHeight: 18, color: color.lima }}>{j.numero}</Text>
                        <Text style={{ flex: 1, fontFamily: fuente.texto, fontSize: 13, lineHeight: 18, color: color.texto }}>{j.nombre}</Text>
                      </View>
                    ))}
                  </View>
                );
              })}
            </View>
          )}
        </View>
      )}
      <Text style={e.nota}>
        {datos.estadio ? `${datos.estadio} · ` : ''}{enJuego ? pick.deporte !== 'futbol' ? 'Se actualiza cada 5 segundos.' : 'Se actualiza cada 30 segundos.' : 'Datos finales del partido.'}
      </Text>
    </>
  );
}

/** El azul del círculo del visitante (ver Iniciales). */
const AZUL = '#7AB8FF';

function Periodos({ datos, siglas }: { datos: DatosPartido; siglas: { local: string; visita: string } }) {
  const celda = (texto: string, fuerte: boolean, i: number) => (
    <Text key={i} style={{ flex: 1, textAlign: 'center', fontFamily: fuerte ? fuente.negrita : fuente.texto, fontSize: 14, color: fuerte ? color.texto : color.secundario }}>{texto}</Text>
  );
  const fila = (titulo: string, valores: string[], fuerte: boolean) => (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <Text style={{ width: 56, fontFamily: fuente.negrita, fontSize: 14, color: color.texto }}>{titulo}</Text>
      {valores.map((v, i) => celda(v, fuerte, i))}
    </View>
  );
  return (
    <View style={[e.tarjeta, { gap: 8, paddingVertical: 12 }]}>
      {fila('', datos.periodos.map((p) => p.nombre), false)}
      {fila(siglas.local, datos.periodos.map((p) => p.local), true)}
      {fila(siglas.visita, datos.periodos.map((p) => p.visita), true)}
    </View>
  );
}

const COLUMNAS: [keyof Jugador, string][] = [['puntos', 'PTS'], ['rebotes', 'REB'], ['asistencias', 'AST'], ['minutos', 'MIN']];

/** NBA: los 5 que más puntos llevan de cada equipo; al tocar, todos los que jugaron. */
function Jugadores({ jugadores, siglas }: { jugadores: { local: Jugador[]; visita: Jugador[] }; siglas: { local: string; visita: string } }) {
  const [todos, setTodos] = useState(false);
  return (
    <View style={[e.tarjeta, { gap: 14 }]}>
      <Text style={e.seccion}>Jugadores</Text>
      {(['local', 'visita'] as const).map((l) => (
        <View key={l} style={{ gap: 7 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <View style={{ flex: 1 }}><Iniciales texto={siglas[l]} lado={l} /></View>
            {COLUMNAS.map(([k, t]) => <Text key={k} style={[e.nota, { width: 40, textAlign: 'right' }]}>{t}</Text>)}
          </View>
          {jugadores[l].slice(0, todos ? undefined : 5).map((j) => (
            <View key={j.nombre} style={{ flexDirection: 'row' }} accessible accessibilityLabel={`${j.nombre}: ${j.puntos} puntos, ${j.rebotes} rebotes, ${j.asistencias} asistencias, ${j.minutos} minutos`}>
              <Text numberOfLines={1} style={{ flex: 1, fontFamily: fuente.texto, fontSize: 14, lineHeight: 20, color: color.texto }}>{j.nombre}</Text>
              {COLUMNAS.map(([k]) => (
                <Text key={k} style={{ width: 40, textAlign: 'right', fontFamily: k === 'puntos' ? fuente.negrita : fuente.texto, fontSize: 14, lineHeight: 20, color: k === 'puntos' ? color.lima : color.texto }}>{j[k]}</Text>
              ))}
            </View>
          ))}
        </View>
      ))}
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: todos }} onPress={() => setTodos((v) => !v)} hitSlop={8} style={({ pressed }) => [{ alignSelf: 'center', minHeight: 32, justifyContent: 'center' }, pressed && e.presionado]}>
        <Text style={{ fontFamily: fuente.media, fontSize: 14, color: color.lima }}>{todos ? 'Ver solo los mejores' : 'Ver todos los jugadores'}</Text>
      </Pressable>
    </View>
  );
}

const NOMBRE: Record<Suceso['tipo'], string> = { gol: 'Gol', amarilla: 'Tarjeta amarilla', roja: 'Tarjeta roja', cambio: 'Cambio', penalidad: 'Penalidad', 'penal-fallado': 'Penal', canasta: 'Canasta', touchdown: 'Touchdown', 'gol-de-campo': 'Gol de campo', safety: 'Safety' };

function Icono({ tipo, hockey }: { tipo: Suceso['tipo']; hockey: boolean }) {
  if (tipo === 'touchdown' || tipo === 'gol-de-campo' || tipo === 'safety') return <Text style={{ fontSize: 16 }}>🏈</Text>;
  if (tipo === 'canasta') return <Text style={{ fontSize: 16 }}>🏀</Text>;
  if (tipo === 'amarilla' || tipo === 'roja') return <View style={{ width: 12, height: 17, borderRadius: 2.5, backgroundColor: tipo === 'roja' ? '#E5484D' : AMARILLO }} />;
  if (tipo === 'gol') return <Text style={{ fontSize: 16 }}>{hockey ? '🏒' : '⚽'}</Text>;
  const t = tipo === 'cambio' ? '⇄' : tipo === 'penalidad' ? '!' : '✗';
  return <Text style={{ fontFamily: fuente.negrita, fontSize: 16, color: tipo === 'cambio' ? color.secundario : AMARILLO }}>{t}</Text>;
}

function FilaSuceso({ suceso: x, siglas, deporte, primera }: { suceso: Suceso; siglas: { local: string; visita: string }; deporte: Pick['deporte']; primera: boolean }) {
  const hockey = deporte === 'hockey';
  const gol = Boolean(x.marcador);
  const m = x.marcador;
  return (
    <View
      accessible
      accessibilityLabel={[x.momento, NOMBRE[x.tipo], x.titulo, x.detalle, x.lado ? siglas[x.lado] : '', m ? `${m.local} a ${m.visita}` : ''].filter(Boolean).join(', ')}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 9, borderTopWidth: primera ? 0 : 1, borderTopColor: color.borde }}
    >
      <Text style={{ width: deporte === 'futbol' ? 46 : 66, fontFamily: fuente.negrita, fontSize: 12, color: gol ? color.lima : color.secundario }}>{x.momento}</Text>
      <View style={{ width: 22, alignItems: 'center' }}><Icono tipo={x.tipo} hockey={hockey} /></View>
      <View style={{ flex: 1, gap: 1 }}>
        <Text style={{ fontFamily: gol ? fuente.negrita : fuente.media, fontSize: gol ? 15 : 14, lineHeight: 20, color: color.texto }}>{x.titulo}</Text>
        {x.detalle ? <Text style={e.nota}>{x.detalle}</Text> : null}
      </View>
      {m ? <Text style={{ fontFamily: fuente.titulo, fontSize: 16, color: color.lima }}>{m.local}-{m.visita}</Text> : null}
      {x.lado ? <Iniciales texto={siglas[x.lado]} lado={x.lado} tamano={26} /> : null}
    </View>
  );
}
