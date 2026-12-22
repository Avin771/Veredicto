// "1 pick más hoy": quien no tiene Premium ve un video corto y desbloquea el 2.º Premium del día.
// Solo en Android (en la web no hay anuncios). Queda desbloqueado todo ese día en este teléfono.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { anunciosDisponibles, prepararAnuncios, verVideo } from '../anuncios';
import { anotarPickExtra } from '../avisos';
import { Boton, TarjetaPick } from '../componentes';
import type { ArchivoPicks, Pick } from '../logica/picks';
import { leerPickExtra } from '../nube/sesion';
import { e } from '../tema';

const clave = (dia: string) => `veredicto:pick-extra:${dia}`;

export function PickExtra({ archivo, hoy, alVerPick }: { archivo: ArchivoPicks; hoy: string; alVerPick: (p: Pick) => void }) {
  const [pick, setPick] = useState<Pick | null>(null);
  const [estado, setEstado] = useState<'cargando' | 'listo' | 'viendo' | 'sin-video' | 'cerrado' | 'sin-pick'>('cargando');

  useEffect(() => {
    let vivo = true;
    setPick(null);
    setEstado('cargando');
    prepararAnuncios(); // el aviso de consentimiento, si hace falta, sale ya
    AsyncStorage.getItem(clave(hoy)).then(async (v) => {
      if (v !== 'si') return vivo && setEstado('listo');
      const p = await leerPickExtra(hoy);
      if (vivo) {
        setPick(p);
        setEstado(p ? 'listo' : 'sin-pick');
      }
    });
    return () => {
      vivo = false;
    };
  }, [hoy]);

  const ver = async () => {
    setEstado('viendo');
    const r = await verVideo();
    if (r !== 'premio') return setEstado(r);
    await AsyncStorage.setItem(clave(hoy), 'si').catch(() => {});
    anotarPickExtra(hoy);
    const p = await leerPickExtra(hoy);
    setPick(p);
    setEstado(p ? 'listo' : 'sin-pick');
  };

  if (pick) {
    // Si ya terminó, se usa la versión con resultado (la del Historial).
    const actual = archivo.picks.find((x) => x.id === pick.id) ?? pick;
    // Se abre como pick normal: quien lo desbloqueó no necesita Premium para verlo.
    const abierto = { ...actual, tipo: 'gratis' as const };
    return <TarjetaPick pick={abierto} alVerPorQue={() => alVerPick(abierto)} etiqueta="PICK EXTRA" />;
  }
  if (estado === 'cargando') return null;
  return (
    <View style={[e.tarjeta, { borderStyle: 'dashed' }]}>
      <Text style={e.etiqueta}>PICK EXTRA</Text>
      <Text style={e.seccion}>1 pick más hoy</Text>
      <Text style={e.parrafo}>Mira un video corto y desbloquea uno de los picks Premium de hoy, con su análisis completo.</Text>
      <Boton texto={estado === 'viendo' ? 'Cargando video…' : 'Ver video y desbloquear'} alPresionar={() => estado !== 'viendo' && ver()} />
      {estado === 'sin-video' && <Text style={e.nota}>No hay video disponible ahora. Inténtalo en unos minutos.</Text>}
      {estado === 'cerrado' && <Text style={e.nota}>El pick se desbloquea al ver el video completo.</Text>}
      {estado === 'sin-pick' && <Text style={e.nota}>No se pudo traer el pick. Revisa tu conexión e inténtalo de nuevo.</Text>}
    </View>
  );
}

/** ¿Se ofrece el pick extra hoy? Android, sin Premium y con al menos 2 Premium ese día. */
export function hayPickExtra(premiumDesbloqueado: boolean, cantidadPremium: number): boolean {
  return anunciosDisponibles && !premiumDesbloqueado && cantidadPremium >= 2;
}
