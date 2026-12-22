// Barra de anuncio fija, encima del menú de abajo. Solo en Android y solo para quien no tiene Premium.
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { BannerAd, BannerAdSize } from 'react-native-google-mobile-ads';
import { ID_BARRA, prepararAnuncios } from './anuncios';
import { color } from './tema';

export function BarraAnuncio() {
  const [lista, setLista] = useState(false);
  const [fallo, setFallo] = useState(false);
  useEffect(() => {
    let vivo = true;
    prepararAnuncios().then((ok) => vivo && setLista(ok));
    return () => {
      vivo = false;
    };
  }, []);
  if (!ID_BARRA || !lista || fallo) return null;
  return (
    <View style={{ alignItems: 'center', borderTopWidth: 1, borderTopColor: color.borde, backgroundColor: color.fondo }}>
      <BannerAd unitId={ID_BARRA} size={BannerAdSize.ANCHORED_ADAPTIVE_BANNER} onAdFailedToLoad={() => setFallo(true)} />
    </View>
  );
}
