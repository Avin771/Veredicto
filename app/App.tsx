import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, BackHandler, Platform, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import { SpaceGrotesk_700Bold } from '@expo-google-fonts/space-grotesk';
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold } from '@expo-google-fonts/inter';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';

import { aceptarAviso, avisoAceptado, cargarGuardado, cargarGuardadoNube, descargar, descargarDeNube, type Carga } from './src/carga';
import { AvisoIphone } from './src/AvisoIphone';
import { Candado, FranjaSinConexion, SinPick, Boton } from './src/componentes';
import { diaEnPantalla } from './src/logica/descanso';
import { momentoLegible } from './src/logica/fechas';
import { correoTapado } from './src/logica/nube';
import type { Pick } from './src/logica/picks';
import { ProveedorSesion, useSesion } from './src/nube/contexto';
import { escucharDias, nubeDisponible } from './src/nube/sesion';
import { Cuenta } from './src/pantallas/Cuenta';
import { Aviso, Inicio } from './src/pantallas/Bienvenida';
import { Detalle } from './src/pantallas/Detalle';
import { Compartir } from './src/pantallas/Compartir';
import { tarjetaDelDia } from './src/logica/compartir';
import { diaConOcultos, premiumDelDiaCantidad } from './src/logica/picks';
import { premiumDeHoy } from './src/logica/picks';
import { textoDelPlan, textoDesbloqueados, vencioDeVerdad } from './src/logica/activado';
import { PremiumActivado } from './src/pantallas/PremiumActivado';
import { TeAvisamos } from './src/pantallas/TeAvisamos';
import { BarraAnuncio } from './src/BarraAnuncio';
import { FranjaRegalo, MensajeRegalo, useMensajeRegalo } from './src/pantallas/Regalo';
import { instalarVersionNueva, pedirCalificacionSiToca, revisarVersionNueva } from './src/tienda';
import { anunciosDisponibles, cargarIntersticial, intersticialAntesDeAbrir } from './src/anuncios';
import { avisosDisponibles, guardarPreferencias, leerPreferencias, pedirPermiso, renovar, TODOS } from './src/avisos';
import { inicioMs } from './src/logica/envivo';
import { PlanesCompra } from './src/pantallas/PlanesCompra';
import { comprasDisponibles } from './src/compras';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Historial } from './src/pantallas/Historial';
import { Hoy } from './src/pantallas/Hoy';
import { Premium } from './src/pantallas/Premium';
import { Bosque, Luces, Nieve } from './src/Navidad';
import { esNavidad } from './src/logica/navidad';
import { recargar } from './src/recargar';
import { color, e, fuente, navidad } from './src/tema';

SplashScreen.preventAutoHideAsync().catch(() => {});

type Pestana = 'hoy' | 'historial' | 'premium' | 'cuenta';
type Fase = 'inicio' | 'esperando' | 'aviso' | 'app';

export default function App() {
  const [cargadas, errorFuentes] = useFonts({ SpaceGrotesk_700Bold, Inter_400Regular, Inter_500Medium, Inter_600SemiBold });
  // En la web, con mala conexión, no se deja la pantalla vacía por las letras: se usan las del teléfono hasta que lleguen.
  const [tope, setTope] = useState(false);
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const reloj = setTimeout(() => setTope(true), 1500);
    return () => clearTimeout(reloj);
  }, []);
  const fuentesListas = cargadas || tope || Boolean(errorFuentes);

  useEffect(() => {
    if (fuentesListas) SplashScreen.hideAsync().catch(() => {});
  }, [fuentesListas]);

  if (!fuentesListas) return null;
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <ProveedorSesion>
        <Veredicto />
      </ProveedorSesion>
    </SafeAreaProvider>
  );
}

/** Mantiene la fecha de hoy al día: a las 00:00 de Ecuador cambia sola (si ese día se descansa, a la hora de descanso.ts). */
function useHoy(): string {
  const [hoy, setHoy] = useState(diaEnPantalla());
  useEffect(() => {
    const reloj = setInterval(() => setHoy(diaEnPantalla()), 30_000);
    return () => clearInterval(reloj);
  }, []);
  return hoy;
}

/**
 * Carga los picks: primero lo guardado (rápido, sirve sin internet) y luego lo nuevo.
 * En la web vienen de Firebase; si la persona es Premium, también los Premium de hoy (que nunca se guardan).
 */
function usePicks(hoy: string, premium: boolean, listo: boolean) {
  const [carga, setCarga] = useState<Carga | null>(null);
  const [sinConexion, setSinConexion] = useState(false);
  const [buscando, setBuscando] = useState(true);
  const [primeraVez, setPrimeraVez] = useState(true);

  // "callado": se actualiza sin mostrar la rueda de carga.
  const traer = useCallback(async (callado: boolean) => {
    if (!listo) return;
    if (!callado) setBuscando(true);
    try {
      setCarga(await (nubeDisponible ? descargarDeNube(diaEnPantalla(), premium) : descargar()));
      setSinConexion(false);
    } catch {
      setSinConexion(true);
    } finally {
      setBuscando(false);
      setPrimeraVez(false);
    }
  }, [premium, listo]);
  const actualizar = useCallback(() => traer(false), [traer]);

  // Un resultado recién marcado aparece al momento, sin cerrar la app. Ayer también, por los partidos que pasan de las 00:00.
  useEffect(() => {
    if (!nubeDisponible || !listo) return;
    const ayer = new Date(Date.parse(`${hoy}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
    return escucharDias([hoy, ayer], () => traer(true));
  }, [hoy, listo, traer]);

  useEffect(() => {
    (nubeDisponible ? cargarGuardadoNube() : cargarGuardado()).then((guardado) => {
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
  // Si la app estaba abierta a las 00:00 del día en que empieza o termina la Navidad, se recarga con el otro tema.
  useEffect(() => {
    if (esNavidad() !== navidad) recargar();
  }, [hoy]);
  const sesion = useSesion();
  // En la web se espera a saber quién entró antes de pedir los picks.
  const { carga, sinConexion, buscando, primeraVez, actualizar } = usePicks(hoy, sesion.acceso, sesion.usuario !== undefined && sesion.promoLista);
  const marca = nubeDisponible && sesion.premium.activo && sesion.usuario ? correoTapado(sesion.usuario.correo) : undefined;

  // El enlace del correo se abrió en un navegador que no lo pidió: se pide el correo en Cuenta.
  useEffect(() => {
    if (sesion.enlace === 'pide-correo') setPestana('cuenta');
  }, [sesion.enlace]);
  const [pestana, setPestana] = useState<Pestana>('hoy');
  const [pickAbierto, setPickAbierto] = useState<Pick | null>(null);
  const [diaCompartir, setDiaCompartir] = useState<string | null>(null);
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);

  // "¡Ya eres Premium!": una sola vez por cuenta en este aparato, al verla con Premium activo
  // (compra confirmada en Play o activada por la lista). Si vence de verdad, se vuelve a mostrar al renovar.
  const [celebrar, setCelebrar] = useState(false);
  const correo = sesion.usuario?.correo;
  useEffect(() => {
    if (!correo) return;
    const clave = `veredicto:premium-celebrado:${correo}`;
    if (sesion.premium.activo) {
      AsyncStorage.getItem(clave).then((v) => {
        if (v === 'si') return;
        AsyncStorage.setItem(clave, 'si').catch(() => {});
        setCelebrar(true);
      }).catch(() => {});
    } else if (vencioDeVerdad(sesion.premium)) {
      AsyncStorage.removeItem(clave).catch(() => {});
    }
  }, [correo, sesion.premium.activo, sesion.premium.hasta]);

  // Versión nueva en Play: se descarga sola y luego se ofrece reiniciar.
  const [versionLista, setVersionLista] = useState(false);
  useEffect(() => {
    let quitar: (() => void) | undefined;
    revisarVersionNueva(() => setVersionLista(true)).then((q) => (quitar = q));
    return () => quitar?.();
  }, []);

  // Calificación: el día que acierta uno de sus picks (ver tienda.ts).
  useEffect(() => {
    if (!carga || pestana !== 'hoy') return;
    const acierto = carga.archivo.picks.some((p) => p.inicio.slice(0, 10) === hoy && p.estado === 'acertado' && (sesion.acceso || p.tipo === 'gratis'));
    pedirCalificacionSiToca(hoy, acierto);
  }, [carga, hoy, pestana, sesion.acceso]);

  const oferta = useOfertaAvisos(correo, carga, hoy, pestana === 'hoy' && !pickAbierto && !diaCompartir && !celebrar, sesion.acceso);

  // Botón "atrás" de Android: desde el detalle vuelve a la lista.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (celebrar) {
        setCelebrar(false);
        return true;
      }
      if (oferta.mostrar) {
        oferta.rechazar();
        return true;
      }
      if (pickAbierto) {
        setPickAbierto(null);
        return true;
      }
      if (diaCompartir) {
        setDiaCompartir(null);
        return true;
      }
      if (pestana !== 'hoy') {
        setPestana('hoy');
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [pickAbierto, pestana, diaCompartir, celebrar, oferta.mostrar]);

  useEffect(() => {
    scroll.current?.scrollTo({ y: 0, animated: false });
  }, [pestana, pickAbierto, diaCompartir]);

  // Si el pick abierto se actualizó (por ejemplo, ya tiene resultado), mostrar la versión nueva.
  const pickVisible = pickAbierto ? carga?.archivo.picks.find((p) => p.id === pickAbierto.id) ?? pickAbierto : null;

  // Si cerró sesión o venció su Premium, se va de la pantalla de un Premium abierto.
  useEffect(() => {
    if (pickAbierto?.tipo === 'premium' && pickAbierto.estado === 'pendiente' && nubeDisponible && !sesion.acceso) setPickAbierto(null);
  }, [pickAbierto, sesion.acceso]);

  // Quien no tiene Premium ve un intersticial al abrir "Ver por qué" (con las reglas de anuncios.ts).
  const sinAnuncios = !anunciosDisponibles || sesion.acceso || !sesion.promoLista;
  const regalo = useMensajeRegalo();
  useEffect(() => {
    if (!sinAnuncios) cargarIntersticial();
  }, [sinAnuncios]);
  const abrirPick = async (p: Pick) => {
    if (!sinAnuncios) await intersticialAntesDeAbrir();
    setPickAbierto(p);
  };

  const irA = (p: Pestana) => {
    setPickAbierto(null);
    setDiaCompartir(null);
    setPestana(p);
  };

  // Quien no tiene Premium solo comparte los picks gratis.
  const tarjetaDe = (dia: string) => (carga ? tarjetaDelDia(carga.archivo.picks, dia, carga.archivo.premiumDesbloqueado, diaConOcultos(carga.archivo, dia)) : null);

  let contenido: React.ReactNode;
  if (pestana === 'cuenta' && !pickAbierto) {
    contenido = <Cuenta alMarcar={actualizar} />;
  } else if (!carga) {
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
  } else if (diaCompartir && tarjetaDe(diaCompartir)) {
    contenido = <Compartir tarjeta={tarjetaDe(diaCompartir)!} alVolver={() => setDiaCompartir(null)} />;
  } else if (pickVisible) {
    contenido = <Detalle pick={pickVisible} alVolver={() => setPickAbierto(null)} marca={pickVisible.tipo === 'premium' ? marca : undefined} />;
  } else if (pestana === 'hoy') {
    contenido = <Hoy
        sinExtra={sinAnuncios}
        arriba={
          sesion.promoAbierta && sesion.promo ? (
            <FranjaRegalo promo={sesion.promo} />
          ) : regalo.mostrar ? (
            <MensajeRegalo alVerPlanes={() => irA('premium')} alCerrar={regalo.cerrar} />
          ) : undefined
        }
        archivo={carga.archivo} hoy={hoy} alVerPick={abrirPick} alIrPremium={() => irA('premium')} alCompartir={tarjetaDe(hoy) ? () => setDiaCompartir(hoy) : undefined} />;
  } else if (pestana === 'historial') {
    contenido = <Historial archivo={carga.archivo} hoy={hoy} alVerPick={abrirPick} alCompartir={(d) => (tarjetaDe(d) ? () => setDiaCompartir(d) : undefined)} />;
  } else {
    contenido = <Premium archivo={carga.archivo} hoy={hoy} alVerPick={abrirPick} marca={marca} candado={candadoPremium(sesion, () => irA('cuenta'))}
        compra={comprasDisponibles ? <PlanesCompra usuario={sesion.usuario ?? null} alEntrar={() => irA('cuenta')} /> : undefined}
      />;
  }

  return (
    <View style={[e.pantalla, { paddingTop: insets.top }]}>
      <Luces />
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
        {Platform.OS === 'web' && pestana === 'hoy' && !pickAbierto && <AvisoIphone />}
        {carga && sinConexion && <FranjaSinConexion desde={momentoLegible(carga.guardadoEn)} />}
        {contenido}
        <Bosque />
      </ScrollView>
      <Nieve />
      {versionLista && (
        <Pressable
          accessibilityRole="button"
          onPress={instalarVersionNueva}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 10, backgroundColor: color.lima }}
        >
          <Text style={{ flex: 1, fontFamily: fuente.negrita, fontSize: 14, color: color.fondo }}>Hay una versión nueva de Veredicto lista.</Text>
          <Text style={{ fontFamily: fuente.titulo, fontSize: 14, color: color.fondo }}>Reiniciar</Text>
        </Pressable>
      )}
      {!sinAnuncios && !celebrar && !oferta.mostrar && !pickAbierto && !diaCompartir && (pestana === 'hoy' || pestana === 'historial') && <BarraAnuncio />}
      <MenuInferior activa={pickAbierto || diaCompartir ? null : pestana} alElegir={irA} abajo={insets.bottom} />
      {oferta.mostrar && <TeAvisamos abajo={insets.bottom} ocupado={oferta.ocupado} alAceptar={oferta.aceptar} alRechazar={oferta.rechazar} />}
      {celebrar && (
        <PremiumActivado
          desbloqueados={textoDesbloqueados(carga ? Math.max(premiumDelDiaCantidad(carga.archivo, hoy), premiumDeHoy(carga.archivo.picks, hoy).length) : 0)}
          plan={textoDelPlan(sesion.premium)}
          arriba={insets.top}
          abajo={insets.bottom}
          alVerPicks={() => {
            setCelebrar(false);
            irA('premium');
          }}
        />
      )}
    </View>
  );
}

/**
 * "¿Te avisamos?": sale una vez, en Hoy, cuando la persona ya entró con Google y ve los picks de hoy.
 * Si dice "Ahora no", se ofrece una sola vez más: la primera vez que acierte uno de sus picks después de eso.
 */
function useOfertaAvisos(correo: string | undefined, carga: Carga | null, hoy: string, enHoy: boolean, premium: boolean) {
  const [mostrar, setMostrar] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const clave = correo ? `veredicto:avisos-oferta:${correo}` : null;

  // Al abrir la app, se renueva la dirección de avisos (puede cambiar).
  useEffect(() => {
    if (avisosDisponibles && correo) renovar(correo);
  }, [correo]);

  useEffect(() => {
    if (!avisosDisponibles || !clave || !correo || !carga || !enHoy) return;
    const deHoy = carga.archivo.picks.filter((p) => p.inicio.slice(0, 10) === hoy && !p.ocultoEnHistorial);
    if (!deHoy.length) return;
    let vivo = true;
    let reloj: ReturnType<typeof setTimeout> | undefined;
    (async () => {
      const [v, pref] = await Promise.all([AsyncStorage.getItem(clave).catch(() => null), leerPreferencias(correo)]);
      if (!vivo || pref.activo || v === 'si' || v === 'no2') return;
      if (v?.startsWith('no:')) {
        const desde = Number(v.slice(3));
        const acerto = carga.archivo.picks.some((p) => p.estado === 'acertado' && inicioMs(p) > desde && (premium || p.tipo === 'gratis'));
        if (!acerto) return;
      }
      reloj = setTimeout(() => vivo && setMostrar(true), 1500);
    })();
    return () => {
      vivo = false;
      if (reloj) clearTimeout(reloj);
    };
  }, [clave, correo, carga, hoy, enHoy, premium]);

  const aceptar = async () => {
    if (!clave || !correo) return;
    setOcupado(true);
    try {
      if (await pedirPermiso()) await guardarPreferencias(correo, { activo: true, tipos: { ...TODOS } });
    } catch {
      // si falla, puede activarlo en Cuenta
    }
    await AsyncStorage.setItem(clave, 'si').catch(() => {});
    setOcupado(false);
    setMostrar(false);
  };

  const rechazar = async () => {
    setMostrar(false);
    if (!clave) return;
    const v = await AsyncStorage.getItem(clave).catch(() => null);
    await AsyncStorage.setItem(clave, v?.startsWith('no:') ? 'no2' : `no:${Date.now()}`).catch(() => {});
  };

  return { mostrar, ocupado, aceptar, rechazar };
}

/** En la web, quien no tiene Premium ve un candado en vez de los picks. */
function candadoPremium(sesion: ReturnType<typeof useSesion>, alIrCuenta: () => void): React.ReactNode {
  if (!nubeDisponible || sesion.acceso) return undefined;
  if (!sesion.usuario) {
    return <Candado titulo="Solo para Premium" detalle="Entra con tu cuenta para ver los picks Premium de hoy." boton="Entrar" alPresionar={alIrCuenta} />;
  }
  return (
    <Candado
      titulo={sesion.premium.hasta ? 'Tu Premium venció' : 'Tu cuenta no tiene Premium'}
      detalle={
        comprasDisponibles
          ? `Entraste como ${sesion.usuario.correo}. Elige un plan abajo para suscribirte con Google Play.`
          : `Entraste como ${sesion.usuario.correo}. Si ya pagaste o te invitaron, avisa con este mismo correo.`
      }
      boton="Ver mi cuenta"
      alPresionar={alIrCuenta}
    />
  );
}

const PESTANAS: { clave: Pestana; texto: string }[] = [
  { clave: 'hoy', texto: 'Hoy' },
  { clave: 'historial', texto: 'Historial' },
  { clave: 'premium', texto: 'Premium' },
  ...(nubeDisponible ? [{ clave: 'cuenta' as const, texto: 'Cuenta' }] : []),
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
