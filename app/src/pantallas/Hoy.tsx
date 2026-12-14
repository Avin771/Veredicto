import { Pressable, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { SinPick, TarjetaPick } from '../componentes';
import { nombreDia } from '../logica/fechas';
import { basquetEnLaManana, gratisDeHoy, premiumDeHoy, textoBannerPremium, type ArchivoPicks, type Pick } from '../logica/picks';
import { color, e, fuente } from '../tema';

interface Props {
  archivo: ArchivoPicks;
  hoy: string;
  alVerPick: (p: Pick) => void;
  alIrPremium: () => void;
}

export function Hoy({ archivo, hoy, alVerPick, alIrPremium }: Props) {
  const { futbol, basquet, hockey } = gratisDeHoy(archivo.picks, hoy);
  const premium = premiumDeHoy(archivo.picks, hoy);
  const enLaManana = basquetEnLaManana(archivo, hoy);
  const ninguno = futbol.length === 0 && basquet.length === 0 && hockey.length === 0 && premium.length === 0 && !enLaManana;
  // Día de solo hockey: un único aviso en lugar de una tarjeta vacía por cada deporte.
  const soloHockey = hockey.length > 0 && futbol.length === 0 && basquet.length === 0 && !enLaManana && premium.every((p) => p.deporte === 'hockey');

  return (
    <>
      <Text style={e.marca}>VEREDICTO</Text>
      <Text style={e.h1} accessibilityRole="header">Picks de hoy</Text>
      <Text style={e.sub}>{nombreDia(hoy)} · {soloHockey ? 'hockey de hoy' : 'publicados a las 00:00'}</Text>

      {ninguno ? (
        <SinPick
          texto="Hoy no hay picks"
          detalle="Cuando ningún partido vale la pena, preferimos no publicar. Los próximos picks aparecen desde las 00:00."
        />
      ) : soloHockey ? (
        <>
          {hockey.map((p) => <TarjetaPick key={p.id} pick={p} alVerPorQue={() => alVerPick(p)} />)}
          <SinPick texto="Hoy no hay picks de fútbol ni de básquet" />
        </>
      ) : (
        <>
          {futbol.length > 0 ? (
            futbol.map((p) => <TarjetaPick key={p.id} pick={p} alVerPorQue={() => alVerPick(p)} />)
          ) : (
            <SinPick texto="Hoy no hay pick de fútbol" />
          )}
          {basquet.length > 0 ? (
            basquet.map((p) => <TarjetaPick key={p.id} pick={p} alVerPorQue={() => alVerPick(p)} />)
          ) : (
            <SinPick
              texto={enLaManana ? 'Pick de básquet' : 'Hoy no hay pick de básquet'}
              detalle={enLaManana ? 'Se publica más tarde en la mañana, cuando las casas abren las líneas de jugadores.' : undefined}
            />
          )}
          {hockey.map((p) => <TarjetaPick key={p.id} pick={p} alVerPorQue={() => alVerPick(p)} />)}
        </>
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
    </>
  );
}
