import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Boton, CuentaRegresiva, SinPick, TarjetaPick } from '../componentes';
import { TarjetaCombinada } from '../Combinada';
import { ArbolTitulo } from '../Navidad';
import { descansoDe } from '../logica/descanso';
import { nombreDia } from '../logica/fechas';
import { basquetEnLaManana, gratisDeHoy, premiumDeHoy, premiumDelDiaCantidad, textoBannerPremium, type ArchivoPicks, type Pick } from '../logica/picks';
import { color, e, fuente } from '../tema';
import { PickExtra, hayPickExtra } from './PickExtra';

interface Props {
  archivo: ArchivoPicks;
  hoy: string;
  alVerPick: (p: Pick) => void;
  alIrPremium: () => void;
  /** Hay picks terminados hoy: se puede compartir el día. */
  alCompartir?: () => void;
  /** Lo primero de la pantalla: la franja de la promo o su mensaje. */
  arriba?: ReactNode;
  /** Sin anuncios (Premium o promo): tampoco se ofrece el video del pick extra. */
  sinExtra?: boolean;
}

export function Hoy({ archivo, hoy, alVerPick, alIrPremium, alCompartir, arriba, sinExtra }: Props) {
  const { futbol, basquet, hockey, americano } = gratisDeHoy(archivo.picks, hoy);
  const tarjeta = (p: Pick) => (p.combinada ? <TarjetaCombinada key={p.id} pick={p} alVerPorQue={() => alVerPick(p)} /> : <TarjetaPick key={p.id} pick={p} alVerPorQue={() => alVerPick(p)} />);
  const premium = premiumDeHoy(archivo.picks, hoy);
  // Sin Premium: los picks no llegan, pero sí cuántos hay hoy.
  const bloqueados = archivo.premiumDesbloqueado ? 0 : premiumDelDiaCantidad(archivo, hoy);
  const extra = !sinExtra && hayPickExtra(archivo.premiumDesbloqueado, bloqueados);
  const enLaManana = basquetEnLaManana(archivo, hoy);
  const ninguno = futbol.length === 0 && basquet.length === 0 && hockey.length === 0 && americano.length === 0 && premium.length === 0 && bloqueados === 0 && !enLaManana;
  const descanso = ninguno ? descansoDe(hoy) : null;
  // Día de solo hockey: el subtítulo lo dice.
  const soloHockey = hockey.length > 0 && futbol.length === 0 && basquet.length === 0 && americano.length === 0 && !enLaManana && bloqueados === 0 && premium.every((p) => p.deporte === 'hockey');

  return (
    <>
      {arriba}
      <View style={{ gap: 14 }}>
        <Text style={e.marca}>VEREDICTO</Text>
        <Text style={e.h1} accessibilityRole="header">Picks de hoy</Text>
        <Text style={e.sub}>{nombreDia(hoy)} · {descanso ? descanso.subtitulo : soloHockey ? 'hockey de hoy' : 'publicados a las 00:00'}</Text>
        <ArbolTitulo />
      </View>

      {/* Lo único que se puede desbloquear en la pantalla: va primero. */}
      {extra && <PickExtra archivo={archivo} hoy={hoy} alVerPick={alVerPick} />}

      {ninguno ? (
        <SinPick
          texto={descanso?.texto ?? 'Hoy no hay picks'}
          detalle={descanso?.detalle ?? 'Cuando ningún partido vale la pena, preferimos no publicar. Los próximos picks aparecen desde las 00:00.'}
        />
      ) : (
        <>
          {futbol.map((p) => tarjeta(p))}
          {basquet.map((p) => tarjeta(p))}
          {basquet.length === 0 && enLaManana && (
            <SinPick texto="Pick de básquet" detalle="Se publica más tarde en la mañana, cuando las casas abren las líneas de jugadores." />
          )}
          {hockey.map((p) => tarjeta(p))}
          {americano.map((p) => tarjeta(p))}
          {/* Sin básquet no se muestra nada: por ahora se juega con fútbol y NHL. */}
          {futbol.length === 0 && <SinPick texto="Hoy no hay pick de fútbol" />}
        </>
      )}

      {bloqueados > 0 && (
        <Pressable
          accessibilityRole="button"
          onPress={alIrPremium}
          style={({ pressed }) => [
            { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 18, borderRadius: 16, borderWidth: 1, borderColor: color.lima, backgroundColor: color.tarjeta },
            pressed && e.presionado,
          ]}
        >
          <Svg width={30} height={30} viewBox="0 0 24 24">
            <Path d="M7 10V7a5 5 0 0 1 10 0v3" fill="none" stroke={color.lima} strokeWidth={2.2} />
            <Path d="M7 10h10a3 3 0 0 1 3 3v5a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3v-5a3 3 0 0 1 3-3z" fill={color.lima} />
          </Svg>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={{ fontFamily: fuente.titulo, fontSize: 20, color: color.texto }}>Premium</Text>
            <Text style={{ fontFamily: fuente.media, fontSize: 13, color: color.secundario }}>
              {bloqueados === 1 ? '1 pick más hoy' : `${bloqueados} picks más hoy`}, solo para Premium
            </Text>
          </View>
          <Svg width={22} height={22} viewBox="0 0 24 24">
            <Path d="M9 5l7 7-7 7" fill="none" stroke={color.lima} strokeWidth={3} />
          </Svg>
        </Pressable>
      )}

      {archivo.premiumDesbloqueado && premium.length > 0 && (
        <Pressable
          accessibilityRole="button"
          onPress={alIrPremium}
          style={({ pressed }) => [
            { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 18, borderRadius: 16, backgroundColor: color.lima },
            pressed && e.presionado,
          ]}
        >
          <Svg width={34} height={34} viewBox="0 0 24 24">
            <Path d="M3 7l4.5 4L12 4l4.5 7L21 7l-2 12H5z" fill={color.sobreLima} />
          </Svg>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={{ fontFamily: fuente.titulo, fontSize: 20, color: color.sobreLima }}>Premium abierto</Text>
            <Text style={{ fontFamily: fuente.media, fontSize: 13, color: color.sobreLima }}>
              {textoBannerPremium(premium)}
            </Text>
          </View>
          <Svg width={22} height={22} viewBox="0 0 24 24">
            <Path d="M9 5l7 7-7 7" fill="none" stroke={color.sobreLima} strokeWidth={3} />
          </Svg>
        </Pressable>
      )}

      {alCompartir && <Boton texto="Compartir el día" contorno alPresionar={alCompartir} />}
      <CuentaRegresiva />
    </>
  );
}
