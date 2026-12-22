// Cuenta › Avisos: el interruptor general y uno por cada tipo de aviso.
import { useEffect, useState } from 'react';
import { Linking, Switch, Text, View } from 'react-native';
import { Boton } from '../componentes';
import { guardarPreferencias, hayPermiso, leerPreferencias, pedirPermiso, type Preferencias, type TiposAvisos } from '../avisos';
import { color, e } from '../tema';

const TIPOS: { clave: keyof TiposAvisos; texto: string; detalle: string }[] = [
  { clave: 'picks', texto: 'Picks del día', detalle: 'A las 00:00, cuando salen los picks de hoy.' },
  { clave: 'inicio', texto: 'Empezó el partido', detalle: 'Cuando arranca el partido de tu pick.' },
  { clave: 'gol', texto: 'Goles', detalle: 'Cada gol del partido de tu pick (fútbol y NHL).' },
  { clave: 'resultado', texto: 'Resultado', detalle: 'Si tu pick acertó o falló.' },
];

function Fila({ texto, detalle, valor, alCambiar, fuerte }: { texto: string; detalle?: string; valor: boolean; alCambiar: (v: boolean) => void; fuerte?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 }}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={fuerte ? e.seccion : [e.parrafo, { color: color.texto }]}>{texto}</Text>
        {detalle ? <Text style={e.nota}>{detalle}</Text> : null}
      </View>
      <Switch
        value={valor}
        onValueChange={alCambiar}
        accessibilityLabel={texto}
        trackColor={{ false: color.borde, true: color.lima }}
        thumbColor={valor ? color.fondo : color.secundario}
      />
    </View>
  );
}

export function AjustesAvisos({ correo }: { correo: string }) {
  const [pref, setPref] = useState<Preferencias | null>(null);
  const [sinPermiso, setSinPermiso] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let vivo = true;
    Promise.all([leerPreferencias(correo), hayPermiso()]).then(([p, permiso]) => {
      if (!vivo) return;
      // Si quitó el permiso desde los ajustes del teléfono, se muestra apagado.
      setPref(permiso ? p : { ...p, activo: false });
    });
    return () => {
      vivo = false;
    };
  }, [correo]);

  if (!pref) return null;

  const guardar = async (nueva: Preferencias) => {
    setError(null);
    setPref(nueva);
    try {
      await guardarPreferencias(correo, nueva);
    } catch {
      setError('No se pudo guardar. Revisa tu conexión e intenta de nuevo.');
    }
  };

  const activar = async (v: boolean) => {
    if (!v) return guardar({ ...pref, activo: false });
    const ok = await pedirPermiso();
    setSinPermiso(!ok);
    if (ok) await guardar({ ...pref, activo: true });
  };

  return (
    <View style={e.tarjeta}>
      <Fila texto="Avisos" detalle="Notificaciones en este teléfono." valor={pref.activo} alCambiar={activar} fuerte />
      {sinPermiso && (
        <>
          <Text style={e.nota}>El teléfono tiene bloqueados los avisos de Veredicto. Actívalos en los ajustes del teléfono.</Text>
          <Boton texto="Abrir ajustes del teléfono" contorno alPresionar={() => Linking.openSettings()} />
        </>
      )}
      {pref.activo &&
        TIPOS.map((t) => (
          <Fila key={t.clave} texto={t.texto} detalle={t.detalle} valor={pref.tipos[t.clave]} alCambiar={(v) => guardar({ ...pref, tipos: { ...pref.tipos, [t.clave]: v } })} />
        ))}
      {error ? <Text style={[e.nota, { color: color.fallo }]}>{error}</Text> : null}
    </View>
  );
}
