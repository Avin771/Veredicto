// Marcar resultados desde la web. Solo aparece para administradores (Cuenta),
// y las reglas de Firebase rechazan cualquier cambio de alguien que no lo sea.
import { useCallback, useEffect, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { Boton, EtiquetaEstado } from '../componentes';
import { hoyEcuador, horaDe, nombreDia } from '../logica/fechas';
import type { Estado, Pick } from '../logica/picks';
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
  const [textos, setTextos] = useState<Record<string, string>>({});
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
      setTextos(Object.fromEntries(d.flatMap((x) => x.picks).map((p) => [p.id, p.resultado ?? ''])));
    } catch (err) {
      setError(mensajeDeError(err));
    }
  }, []);
  useEffect(() => {
    cargar();
  }, [cargar]);

  const poner = async (dia: string, p: Pick, estado: Estado) => {
    setGuardando(p.id);
    setError(null);
    try {
      await guardarMarca(dia, p.id, { estado, resultado: textos[p.id] });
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
                <TextInput
                  value={textos[p.id] ?? ''}
                  onChangeText={(t) => setTextos((x) => ({ ...x, [p.id]: t }))}
                  placeholder="Marcador (opcional): Terminó 2-1 · 3 goles"
                  placeholderTextColor={color.secundario}
                  accessibilityLabel={`Marcador de ${p.partido}`}
                  style={{ minHeight: 44, borderRadius: 12, borderWidth: 1, borderColor: color.borde, paddingHorizontal: 12, color: color.texto, fontFamily: fuente.texto, fontSize: 15 }}
                />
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
