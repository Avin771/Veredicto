// Activar, renovar y quitar Premium. Solo dentro de "Opciones de desarrollador";
// las reglas de Firebase rechazan a cualquier cuenta que no sea administradora.
import { useCallback, useEffect, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { Boton } from '../componentes';
import { nombreDia } from '../logica/fechas';
import { DURACIONES, correoLimpio, estadoPremium, hastaPara, type Duracion, type EntradaPremium } from '../logica/premium';
import { mensajeDeError } from '../nube/contexto';
import { guardarPremium, listarPremium, quitarPremium } from '../nube/sesion';
import { color, e, fuente } from '../tema';

const AMARILLO = '#F2C94C';
const campoEstilo = { minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: color.borde, paddingHorizontal: 14, color: color.texto, fontFamily: fuente.texto, fontSize: 16 } as const;

/** "hasta el martes 19 ene" (con el año si no es este). */
function textoHasta(ms: number): string {
  const dia = new Date(ms - 5 * 3600e3).toISOString().slice(0, 10);
  const nombre = nombreDia(dia);
  const anio = dia.slice(0, 4) !== String(new Date().getFullYear()) ? ` ${dia.slice(0, 4)}` : '';
  return `${nombre.charAt(0).toLowerCase()}${nombre.slice(1)}${anio}`;
}

function Opciones({ valor, alCambiar }: { valor: Duracion; alCambiar: (d: Duracion) => void }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {DURACIONES.map((d) => {
        const activa = d.valor === valor;
        return (
          <Pressable
            key={d.texto}
            accessibilityRole="radio"
            accessibilityState={{ selected: activa }}
            onPress={() => alCambiar(d.valor)}
            style={{ minHeight: 40, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, justifyContent: 'center', borderColor: activa ? color.lima : color.borde, backgroundColor: activa ? color.lima : 'transparent' }}
          >
            <Text style={{ fontFamily: fuente.negrita, fontSize: 14, color: activa ? color.sobreLima : color.texto }}>{d.texto}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function PanelPremium() {
  const [lista, setLista] = useState<EntradaPremium[] | null>(null);
  const [correo, setCorreo] = useState('');
  const [nota, setNota] = useState('');
  const [duracion, setDuracion] = useState<Duracion>(30);
  const [renovar, setRenovar] = useState<Duracion>(30);
  const [abierto, setAbierto] = useState<string | null>(null);
  const [quitando, setQuitando] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState<{ texto: string; error: boolean } | null>(null);

  const cargar = useCallback(async () => {
    try {
      setLista(await listarPremium());
    } catch (err) {
      setAviso({ texto: mensajeDeError(err), error: true });
    }
  }, []);
  useEffect(() => {
    cargar();
  }, [cargar]);

  const hacer = async (accion: () => Promise<string>) => {
    setOcupado(true);
    setAviso(null);
    try {
      const listo = await accion();
      await cargar();
      setAviso({ texto: listo, error: false });
    } catch (err) {
      setAviso({ texto: err instanceof Error && err.message.startsWith('✋') ? err.message.slice(2) : mensajeDeError(err), error: true });
    } finally {
      setOcupado(false);
    }
  };

  const activar = () =>
    hacer(async () => {
      const limpio = correoLimpio(correo);
      if (!limpio) throw new Error('✋Ese correo no parece válido. Revísalo.');
      const ya = lista?.find((x) => x.correo === limpio);
      const hasta = hastaPara(duracion, Date.now(), ya?.hasta);
      await guardarPremium({ correo: limpio, hasta, tipo: duracion === 'permanente' ? 'permanente' : 'privado', nota: nota || ya?.nota });
      setCorreo('');
      setNota('');
      return duracion === 'permanente' ? `✓ ${limpio}: Premium permanente.` : `✓ ${limpio}: Premium hasta el ${textoHasta(hasta)}.`;
    });

  const ahora = Date.now();
  return (
    <View style={{ gap: 14 }}>
      <View style={e.tarjeta}>
        <Text style={e.seccion}>Activar Premium</Text>
        <Text style={e.parrafo}>Funciona aunque la persona todavía no haya entrado: cuando entre con ese mismo correo, ya lo tiene. Si ya tenía Premium, se le suma.</Text>
        <TextInput value={correo} onChangeText={setCorreo} placeholder="correo@gmail.com" placeholderTextColor={color.secundario} autoCapitalize="none" autoComplete="off" keyboardType="email-address" accessibilityLabel="Correo para Premium" style={campoEstilo} />
        <Opciones valor={duracion} alCambiar={setDuracion} />
        <TextInput value={nota} onChangeText={setNota} placeholder="Nota (opcional): nombre, cómo pagó…" placeholderTextColor={color.secundario} maxLength={80} accessibilityLabel="Nota" style={campoEstilo} />
        <Boton texto={ocupado ? 'Guardando…' : 'Activar Premium'} alPresionar={activar} />
        {aviso && <Text style={[e.parrafo, { color: aviso.error ? color.fallo : color.lima }]}>{aviso.texto}</Text>}
      </View>

      <View style={e.tarjeta}>
        <Text style={e.seccion}>Con Premium{lista ? ` (${lista.length})` : ''}</Text>
        {lista === null && <Text style={e.nota}>Cargando…</Text>}
        {lista?.length === 0 && <Text style={e.nota}>Nadie tiene Premium todavía.</Text>}
        {lista?.map((p) => {
          const est = estadoPremium(p.hasta, ahora);
          const tinta = est === 'vencido' ? color.fallo : est === 'pronto' ? AMARILLO : est === 'permanente' ? color.lima : color.secundario;
          const texto = est === 'permanente' ? 'Permanente' : est === 'vencido' ? `Venció el ${textoHasta(p.hasta)}` : `Hasta el ${textoHasta(p.hasta)}${est === 'pronto' ? ' · vence pronto' : ''}`;
          const abiertoEste = abierto === p.correo;
          return (
            <View key={p.correo} style={{ gap: 8, borderTopWidth: 1, borderColor: color.borde, paddingTop: 10 }}>
              <Pressable accessibilityRole="button" onPress={() => { setAbierto(abiertoEste ? null : p.correo); setQuitando(null); }} style={{ gap: 2, minHeight: 44, justifyContent: 'center' }}>
                <Text style={[e.seccion, { fontSize: 15 }]} numberOfLines={1}>{p.correo}</Text>
                <Text style={[e.nota, { color: tinta }]}>{texto}{p.nota ? ` · ${p.nota}` : ''}</Text>
              </Pressable>
              {abiertoEste && (
                <View style={{ gap: 8 }}>
                  {est !== 'permanente' && (
                    <>
                      <Opciones valor={renovar} alCambiar={setRenovar} />
                      <Boton
                        contorno
                        texto={ocupado ? 'Guardando…' : 'Renovar'}
                        alPresionar={() =>
                          hacer(async () => {
                            const hasta = hastaPara(renovar, Date.now(), p.hasta);
                            await guardarPremium({ ...p, hasta, tipo: renovar === 'permanente' ? 'permanente' : p.tipo });
                            return renovar === 'permanente' ? `✓ ${p.correo}: Premium permanente.` : `✓ ${p.correo}: renovado hasta el ${textoHasta(hasta)}.`;
                          })
                        }
                      />
                    </>
                  )}
                  {quitando === p.correo ? (
                    <Boton
                      texto={ocupado ? 'Quitando…' : `Sí, quitar el Premium a ${p.correo}`}
                      estilo={{ backgroundColor: color.fallo }}
                      alPresionar={() =>
                        hacer(async () => {
                          await quitarPremium(p.correo);
                          setQuitando(null);
                          setAbierto(null);
                          return `✓ ${p.correo} ya no tiene Premium.`;
                        })
                      }
                    />
                  ) : (
                    <Pressable accessibilityRole="button" onPress={() => setQuitando(p.correo)} style={{ minHeight: 40, justifyContent: 'center' }}>
                      <Text style={[e.nota, { color: color.fallo, textDecorationLine: 'underline' }]}>Quitar Premium</Text>
                    </Pressable>
                  )}
                </View>
              )}
            </View>
          );
        })}
      </View>
    </View>
  );
}
