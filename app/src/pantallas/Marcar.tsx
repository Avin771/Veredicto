// Marcar resultados desde la web. Solo aparece para administradores (Cuenta),
// y las reglas de Firebase rechazan cualquier cambio de alguien que no lo sea.
import { useCallback, useEffect, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { Boton, EtiquetaEstado } from '../componentes';
import { hoyEcuador, horaDe, nombreDia } from '../logica/fechas';
import { equipos, type Estado, type Pick } from '../logica/picks';
import { mensajeDeError } from '../nube/contexto';
import { guardarMarca, picksParaMarcar } from '../nube/sesion';
import { color, e, fuente } from '../tema';

/** Hoy y los dos días anteriores, en hora de Ecuador: lo más nuevo primero. */
function ultimosDias(hoy: string): string[] {
  const base = Date.parse(`${hoy}T12:00:00Z`);
  return [0, 1, 2].map((n) => new Date(base - n * 864e5).toISOString().slice(0, 10));
}

export function Marcar({ alCambiar }: { alCambiar?: () => void }) {
  const [dias, setDias] = useState<{ dia: string; picks: Pick[] }[] | null>(null);
  // Goles escritos en cada casilla: { [id]: { local: "2", visita: "1" } }
  const [goles, setGoles] = useState<Record<string, { local: string; visita: string }>>({});
  const [guardando, setGuardando] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    try {
      // Primero lo pendiente; después, por hora.
      const d = (await picksParaMarcar(ultimosDias(hoyEcuador()))).map((x) => ({
        ...x,
        picks: [...x.picks].sort((p, q) => Number(p.estado !== 'pendiente') - Number(q.estado !== 'pendiente') || p.inicio.localeCompare(q.inicio)),
      }));
      setDias(d);
      setGoles(
        Object.fromEntries(
          d.flatMap((x) => x.picks).map((p) => [p.id, { local: p.marcador ? String(p.marcador.local) : '', visita: p.marcador ? String(p.marcador.visita) : '' }]),
        ),
      );
    } catch (err) {
      setError(mensajeDeError(err));
    }
  }, []);
  useEffect(() => {
    cargar();
  }, [cargar]);

  const poner = async (dia: string, p: Pick, estado: Estado) => {
    const g = goles[p.id] ?? { local: '', visita: '' };
    const l = g.local.trim(), v = g.visita.trim();
    // Los goles son opcionales, pero si se pone uno, van los dos.
    if (estado !== 'pendiente' && (l !== '' || v !== '') && !(/^\d{1,3}$/.test(l) && /^\d{1,3}$/.test(v))) {
      setError(`${p.partido}: escribe los goles de los dos equipos (solo números), o deja las dos casillas vacías.`);
      return;
    }
    setGuardando(p.id);
    setError(null);
    try {
      await guardarMarca(dia, p.id, { estado, marcador: l !== '' ? { local: Number(l), visita: Number(v) } : undefined });
      await cargar();
      alCambiar?.();
    } catch (err) {
      setError(mensajeDeError(err));
    } finally {
      setGuardando(null);
    }
  };

  return (
    <View style={[e.tarjeta, { borderColor: color.lima }]}>
      <Text style={e.etiqueta}>SOLO PARA TI</Text>
      <Text style={e.seccion}>Marcar resultados</Text>
      <Text style={e.parrafo}>Lo que marques aquí se ve al instante en la web. A la app de Android llega cuando se suben los picks del día siguiente.</Text>
      {error && <Text style={[e.nota, { color: color.fallo, fontSize: 14 }]}>{error}</Text>}
      {dias === null && !error && <Text style={e.nota}>Cargando picks…</Text>}
      {dias?.length === 0 && <Text style={e.nota}>No hay picks de estos días.</Text>}
      {dias?.map(({ dia, picks }) => (
        <View key={dia} style={{ gap: 10 }}>
          <Text style={[e.seccion, { paddingTop: 8 }]}>{nombreDia(dia)}</Text>
          {picks.map((p) => {
            const ocupado = guardando === p.id;
            return (
              <View key={p.id} style={{ gap: 8, borderTopWidth: 1, borderColor: color.borde, paddingTop: 10 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <Text style={[e.nota, { flex: 1 }]}>
                    {horaDe(p.inicio)} · {p.tipo === 'premium' ? 'Premium' : 'Gratis'} · {p.partido}
                  </Text>
                  <EtiquetaEstado estado={p.estado} />
                </View>
                <Text style={e.seccion}>{p.pick}</Text>
                {p.resultado ? <Text style={e.nota}>{p.resultado}</Text> : null}
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  {(['local', 'visita'] as const).map((lado, i) => (
                    <View key={lado} style={{ flex: 1, gap: 4 }}>
                      <Text style={e.nota} numberOfLines={1}>{equipos(p.partido)[i] || (i === 0 ? 'Local' : 'Visitante')}</Text>
                      <TextInput
                        value={goles[p.id]?.[lado] ?? ''}
                        onChangeText={(t) => setGoles((x) => ({ ...x, [p.id]: { ...(x[p.id] ?? { local: '', visita: '' }), [lado]: t.replace(/[^0-9]/g, '') } }))}
                        placeholder="–"
                        placeholderTextColor={color.secundario}
                        keyboardType="number-pad"
                        inputMode="numeric"
                        maxLength={3}
                        accessibilityLabel={`Goles de ${equipos(p.partido)[i] || lado}`}
                        style={{ minHeight: 52, borderRadius: 12, borderWidth: 1, borderColor: color.borde, textAlign: 'center', color: color.texto, fontFamily: fuente.titulo, fontSize: 24 }}
                      />
                    </View>
                  ))}
                </View>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <Boton texto={ocupado ? '…' : '✓ Acertó'} alPresionar={() => poner(dia, p, 'acertado')} estilo={{ flex: 1 }} />
                  <Boton texto={ocupado ? '…' : '✗ Falló'} alPresionar={() => poner(dia, p, 'fallado')} estilo={{ flex: 1, backgroundColor: color.fallo }} />
                </View>
                {p.estado !== 'pendiente' && (
                  <Pressable accessibilityRole="button" onPress={() => poner(dia, p, 'pendiente')} style={{ minHeight: 40, justifyContent: 'center' }}>
                    <Text style={[e.nota, { textDecorationLine: 'underline' }]}>Deshacer (volver a pendiente)</Text>
                  </Pressable>
                )}
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
}
