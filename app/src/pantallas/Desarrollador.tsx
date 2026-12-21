// "Opciones de desarrollador": solo para cuentas administradoras.
// Dos pestañas: marcar resultados y manejar quién tiene Premium.
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { color, e, fuente } from '../tema';
import { Marcar } from './Marcar';
import { PanelPremium } from './PanelPremium';

type Pestana = 'resultados' | 'premium';

export function Desarrollador({ alVolver, alCambiar }: { alVolver: () => void; alCambiar?: () => void }) {
  const [pestana, setPestana] = useState<Pestana>('resultados');
  return (
    <>
      <Pressable accessibilityRole="button" onPress={alVolver} style={{ minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' }}>
        <Text style={{ fontFamily: fuente.negrita, fontSize: 15, color: color.lima }}>‹ Volver a Cuenta</Text>
      </Pressable>
      <Text style={e.h1} accessibilityRole="header">Opciones de desarrollador</Text>
      <Text style={e.sub}>Solo tu cuenta ve esto.</Text>
      <View accessibilityRole="tablist" style={{ flexDirection: 'row', backgroundColor: color.tarjeta, borderRadius: 14, borderWidth: 1, borderColor: color.borde, padding: 4, gap: 4 }}>
        {([['resultados', 'Resultados'], ['premium', 'Premium']] as const).map(([clave, texto]) => {
          const activa = pestana === clave;
          return (
            <Pressable
              key={clave}
              accessibilityRole="tab"
              accessibilityState={{ selected: activa }}
              onPress={() => setPestana(clave)}
              style={{ flex: 1, minHeight: 44, borderRadius: 10, justifyContent: 'center', alignItems: 'center', backgroundColor: activa ? color.lima : 'transparent' }}
            >
              <Text style={{ fontFamily: fuente.negrita, fontSize: 15, color: activa ? color.sobreLima : color.texto }}>{texto}</Text>
            </Pressable>
          );
        })}
      </View>
      {pestana === 'resultados' ? <Marcar alCambiar={alCambiar} /> : <PanelPremium />}
    </>
  );
}
