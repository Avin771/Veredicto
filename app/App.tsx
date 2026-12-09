import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, BackHandler, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import { SpaceGrotesk_700Bold } from '@expo-google-fonts/space-grotesk';
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold } from '@expo-google-fonts/inter';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';

import { aceptarAviso, avisoAceptado, cargarGuardado, descargar, type Carga } from './src/carga';
import { FranjaSinConexion, SinPick, Boton } from './src/componentes';
import { hoyEcuador, momentoLegible } from './src/logica/fechas';
import type { Pick } from './src/logica/picks';
import { Aviso, Inicio } from './src/pantallas/Bienvenida';
import { Detalle } from './src/pantallas/Detalle';
import { Historial } from './src/pantallas/Historial';
import { Hoy } from './src/pantallas/Hoy';
import { Premium } from './src/pantallas/Premium';
import { color, e, fuente } from './src/tema';

SplashScreen.preventAutoHideAsync().catch(() => {});

type Pestana = 'hoy' | 'historial' | 'premium';
type Fase = 'inicio' | 'esperando' | 'aviso' | 'app';

export default function App() {
  const [fuentesListas] = useFonts({ SpaceGrotesk_700Bold, Inter_400Regular, Inter_500Medium, Inter_600SemiBold });

  useEffect(() => {
    if (fuentesListas) SplashScreen.hideAsync().catch(() => {});
  }, [fuentesListas]);

  if (!fuentesListas) return null;
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <Veredicto />
    </SafeAreaProvider>
  );
}

/** Mantiene la fecha de hoy al día: a las 00:00 de Ecuador cambia sola. */
function useHoy(): string {
  const [hoy, setHoy] = useState(hoyEcuador());
  useEffect(() => {
    const reloj = setInterval(() => setHoy(hoyEcuador()), 30_000);
    return () => clearInterval(reloj);
  }, []);
  return hoy;
}

/** Carga los picks: primero lo guardado (rápido, sirve sin internet) y luego lo nuevo. */
function usePicks(hoy: string) {
  const [carga, setCarga] = useState<Carga | null>(null);
  const [sinConexion, setSinConexion] = useState(false);
  const [buscando, setBuscando] = useState(true);
  const [primeraVez, setPrimeraVez] = useState(true);

  const actualizar = useCallback(async () => {
    setBuscando(true);
    try {
      setCarga(await descargar());
      setSinConexion(false);
    } catch {
      setSinConexion(true);
    } finally {
      setBuscando(false);
      setPrimeraVez(false);
    }
  }, []);

  useEffect(() => {
    cargarGuardado().then((guardado) => {
      if (guardado) setCarga((actual) => actual ?? guardado);
    });
    actualizar();
  }, [actualizar]);

  // Al cambiar de día, o al volver a la app, buscar picks nuevos.
  const primerDia = useRef(hoy);
  useEffect(() => {
    if (hoy !== primerDia.current) {
      primerDia.current = hoy;
      actualizar();
    }
  }, [hoy, actualizar]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (estado) => {
      if (estado === 'active') actualizar();
    });
    return () => sub.remove();
  }, [actualizar]);

  return { carga, sinConexion, buscando, primeraVez, actualizar };
}

function Veredicto() {
  const [fase, setFase] = useState<Fase>('inicio');
  const [yaAceptado, setYaAceptado] = useState<boolean | null>(null);

  useEffect(() => {
    avisoAceptado().then(setYaAceptado);
  }, []);

  const terminarInicio = useCallback(() => setFase('esperando'), []);
  // Cuando terminó el segundo de inicio y ya sabemos si aceptó el aviso, decidimos a dónde ir.
  useEffect(() => {
    if (fase === 'esperando' && yaAceptado !== null) setFase(yaAceptado ? 'app' : 'aviso');
  }, [fase, yaAceptado]);

  if (fase === 'inicio' || fase === 'esperando') return <Inicio alTerminar={terminarInicio} />;
  if (fase === 'aviso') {
    return (
      <Aviso
        alAceptar={() => {
          aceptarAviso();
          setFase('app');
        }}
      />
    );
  }
  return <Principal />;
}

function Principal() {
  const insets = useSafeAreaInsets();
  const hoy = useHoy();
  const { carga, sinConexion, buscando, primeraVez, actualizar } = usePicks(hoy);
  const [pestana, setPestana] = useState<Pestana>('hoy');
  const [pickAbierto, setPickAbierto] = useState<Pick | null>(null);
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);

  // Botón "atrás" de Android: desde el detalle vuelve a la lista.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (pickAbierto) {
        setPickAbierto(null);
        return true;
      }
      if (pestana !== 'hoy') {
        setPestana('hoy');
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [pickAbierto, pestana]);

  useEffect(() => {
    scroll.current?.scrollTo({ y: 0, animated: false });
  }, [pestana, pickAbierto]);

  // Si el pick abierto se actualizó (por ejemplo, ya tiene resultado), mostrar la versión nueva.
  const pickVisible = pickAbierto ? carga?.archivo.picks.find((p) => p.id === pickAbierto.id) ?? pickAbierto : null;

  const irA = (p: Pestana) => {
    setPickAbierto(null);
    setPestana(p);
  };

  let contenido: React.ReactNode;
  if (!carga) {
    contenido = primeraVez ? (
      <View style={{ paddingTop: 120, alignItems: 'center' }}>
        <ActivityIndicator color={color.lima} size="large" accessibilityLabel="Cargando picks" />
      </View>
    ) : (
      <>
        <Text style={e.marca}>VEREDICTO</Text>
        <SinPick
          texto="Sin conexión"
          detalle="Todavía no hay picks guardados en este teléfono. Conéctate a internet una vez para verlos; después se podrán ver aunque no haya conexión."
        />
        <Boton texto={buscando ? 'Buscando…' : 'Intentar de nuevo'} alPresionar={actualizar} />
      </>
    );
  } else if (pickVisible) {
    contenido = <Detalle pick={pickVisible} alVolver={() => setPickAbierto(null)} />;
  } else if (pestana === 'hoy') {
    contenido = <Hoy archivo={carga.archivo} hoy={hoy} alVerPick={setPickAbierto} alIrPremium={() => irA('premium')} />;
  } else if (pestana === 'historial') {
    contenido = <Historial archivo={carga.archivo} hoy={hoy} alVerPick={setPickAbierto} />;
  } else {
    contenido = <Premium archivo={carga.archivo} hoy={hoy} alVerPick={setPickAbierto} />;
  }

  return (
    <View style={[e.pantalla, { paddingTop: insets.top }]}>
      <ScrollView
        ref={scroll}
        contentContainerStyle={e.contenido}
        refreshControl={
          <RefreshControl
            refreshing={buscando && !primeraVez}
            onRefresh={actualizar}
            tintColor={color.lima}
            colors={[color.fondo]}
            progressBackgroundColor={color.lima}
          />
        }
      >
        {carga && sinConexion && <FranjaSinConexion desde={momentoLegible(carga.guardadoEn)} />}
        {contenido}
      </ScrollView>
      <MenuInferior activa={pickAbierto ? null : pestana} alElegir={irA} abajo={insets.bottom} />
    </View>
  );
}

const PESTANAS: { clave: Pestana; texto: string }[] = [
  { clave: 'hoy', texto: 'Hoy' },
  { clave: 'historial', texto: 'Historial' },
  { clave: 'premium', texto: 'Premium' },
];

function MenuInferior({ activa, alElegir, abajo }: { activa: Pestana | null; alElegir: (p: Pestana) => void; abajo: number }) {
  return (
    <View
      accessibilityRole="tablist"
      style={{ flexDirection: 'row', borderTopWidth: 1, borderTopColor: color.borde, paddingBottom: abajo, backgroundColor: color.fondo }}
    >
      {PESTANAS.map(({ clave, texto }) => {
        const elegida = activa === clave;
        return (
          <Pressable
            key={clave}
            accessibilityRole="tab"
            accessibilityState={{ selected: elegida }}
            onPress={() => alElegir(clave)}
            style={{ flex: 1, height: 56, alignItems: 'center', justifyContent: 'center' }}
          >
            <Text style={{ fontFamily: fuente.negrita, fontSize: 14, color: elegida ? color.lima : color.secundario }}>{texto}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
