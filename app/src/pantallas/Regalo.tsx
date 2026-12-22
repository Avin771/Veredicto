// La promo en "Hoy": la franja mientras está abierta y, el día siguiente, un mensaje que sale una sola vez.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { Boton } from '../componentes';
import { comprasDisponibles } from '../compras';
import { esNavidad } from '../logica/navidad';
import { textoFranja, tocaMensaje, type Promo } from '../logica/promo';
import { useSesion } from '../nube/contexto';
import { color, e, fuente, navidad } from '../tema';

/** Guarda cuándo terminaba la promo que usó esta persona (sin ser Premium). */
const CLAVE_USADA = 'veredicto:promo-usada';

export function FranjaRegalo({ promo }: { promo: Promo }) {
  return (
    <View style={{ backgroundColor: '#B3263A', borderColor: '#F2C94C', borderWidth: 1, borderRadius: 16, padding: 14, gap: 4 }}>
      <Text style={{ fontFamily: fuente.negrita, fontSize: 15, lineHeight: 21, color: '#FFFFFF' }}>🎁 {textoFranja(promo)}</Text>
      {promo.mensaje ? <Text style={{ fontFamily: fuente.texto, fontSize: 13, lineHeight: 19, color: '#FFFFFF' }}>{promo.mensaje}</Text> : null}
    </View>
  );
}

/** Anota quién usó la promo y dice si hoy toca el mensaje "¿Te gustó el Premium?". */
export function useMensajeRegalo(): { mostrar: boolean; cerrar: () => void } {
  const { usuario, premium, promo, promoAbierta, promoLista } = useSesion();
  const [mostrar, setMostrar] = useState(false);
  const revisado = useRef(false);
  const olvidar = () => AsyncStorage.removeItem(CLAVE_USADA).catch(() => {});
  const sabemos = promoLista && usuario !== undefined;

  useEffect(() => {
    if (!sabemos || premium.activo) return setMostrar(false);
    if (promoAbierta) {
      revisado.current = false;
      if (promo && !promo.prueba) AsyncStorage.setItem(CLAVE_USADA, String(promo.fin)).catch(() => {});
      return;
    }
    // Si la app está por recargarse para quitar el tema navideño, el mensaje sale después de recargar.
    if (revisado.current || esNavidad() !== navidad) return;
    AsyncStorage.getItem(CLAVE_USADA)
      .then((v) => {
        if (!v || revisado.current || !tocaMensaje(Number(v), Date.now())) return;
        revisado.current = true;
        setMostrar(true);
      })
      .catch(() => {});
  }, [sabemos, premium.activo, promoAbierta, promo]);

  // Una sola vez: cuenta como visto cuando lleva unos segundos en pantalla, o al cerrarlo.
  useEffect(() => {
    if (!mostrar) return;
    const reloj = setTimeout(olvidar, 5000);
    return () => clearTimeout(reloj);
  }, [mostrar]);

  return {
    mostrar,
    cerrar: () => {
      olvidar();
      setMostrar(false);
    },
  };
}

export function MensajeRegalo({ alVerPlanes, alCerrar }: { alVerPlanes: () => void; alCerrar: () => void }) {
  return (
    <View style={[e.tarjeta, { borderColor: color.lima }]}>
      <Text style={e.seccion}>¿Te gustó el Premium?</Text>
      <Text style={e.parrafo}>Sigue con todos los picks desde 11.99 al mes.</Text>
      {/* En la web no hay botón de compra. */}
      {comprasDisponibles && (
        <Boton
          texto="Ver planes"
          alPresionar={() => {
            alCerrar();
            alVerPlanes();
          }}
        />
      )}
      <Boton texto={comprasDisponibles ? 'Ahora no' : 'Entendido'} contorno alPresionar={alCerrar} />
    </View>
  );
}
