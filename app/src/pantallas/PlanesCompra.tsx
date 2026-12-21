// Android: elegir plan y suscribirse con Google Play (dentro de la tarjeta Premium de Planes).
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { Boton } from '../componentes';
import { comprar, leerPlanes, restaurar, type IdPlan, type PlanCompra } from '../compras';
import type { Usuario } from '../nube/tipos';
import { color, e, fuente } from '../tema';

const NOMBRE: Record<IdPlan, { titulo: string; cada: string; nota?: string }> = {
  mensual: { titulo: 'Mensual', cada: 'al mes' },
  trimestral: { titulo: 'Trimestral', cada: 'cada 3 meses' },
  anual: { titulo: 'Anual', cada: 'al año', nota: 'El más conveniente' },
};

export function PlanesCompra({ usuario, alEntrar }: { usuario: Usuario | null; alEntrar: () => void }) {
  const [planes, setPlanes] = useState<PlanCompra[] | null>(null);
  const [fallo, setFallo] = useState(false);
  const [elegido, setElegido] = useState<IdPlan>('mensual');
  const [ocupado, setOcupado] = useState<'comprando' | 'restaurando' | null>(null);
  const [aviso, setAviso] = useState<{ texto: string; bien?: boolean } | null>(null);

  useEffect(() => {
    leerPlanes().then(setPlanes).catch(() => setFallo(true));
  }, []);

  const plan = planes?.find((p) => p.id === elegido);

  const alComprar = async () => {
    if (!plan || ocupado) return;
    setOcupado('comprando');
    setAviso(null);
    const r = await comprar(plan);
    setOcupado(null);
    if (r.tipo === 'pendiente') setAviso({ texto: 'Tu pago está pendiente. Premium se activará solo en cuanto Google Play lo confirme.' });
    else if (r.tipo === 'error') setAviso({ texto: r.mensaje });
    // "listo": se abre la pantalla de Premium activado; "cancelado": no pasa nada.
  };

  const alRestaurar = async () => {
    if (ocupado) return;
    setOcupado('restaurando');
    setAviso(null);
    try {
      const hay = await restaurar();
      setAviso(hay ? { texto: 'Listo: tu suscripción está activa.', bien: true } : { texto: 'No encontramos una suscripción activa en esta cuenta de Google Play.' });
    } catch (err) {
      setAviso({ texto: (err as Error).message || 'No se pudo revisar. Inténtalo de nuevo.' });
    }
    setOcupado(null);
  };

  if (fallo) {
    return (
      <View style={{ gap: 8, marginTop: 4 }}>
        <Text style={{ fontFamily: fuente.negrita, fontSize: 22, lineHeight: 30, color: color.texto }}>11.99 USD al mes</Text>
        <Text style={e.nota}>o 24.99 USD cada 3 meses · 69.99 USD al año</Text>
        <Text style={e.nota}>No se pudo conectar con Google Play. Revisa tu conexión y vuelve a abrir esta pantalla.</Text>
      </View>
    );
  }
  if (!planes) return <ActivityIndicator color={color.lima} style={{ marginVertical: 12 }} accessibilityLabel="Cargando planes" />;

  return (
    <View style={{ gap: 10, marginTop: 4 }}>
      <View accessibilityRole="radiogroup" style={{ gap: 8 }}>
        {planes.map((p) => {
          const activo = p.id === elegido;
          return (
            <Pressable
              key={p.id}
              accessibilityRole="radio"
              accessibilityState={{ checked: activo }}
              accessibilityLabel={`${NOMBRE[p.id].titulo}, ${p.precio} ${NOMBRE[p.id].cada}`}
              onPress={() => setElegido(p.id)}
              style={{
                flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingHorizontal: 14, borderRadius: 12,
                borderWidth: activo ? 2 : 1, borderColor: activo ? color.lima : color.borde, backgroundColor: color.fondo,
              }}
            >
              <View style={{ width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: activo ? color.lima : color.secundario, alignItems: 'center', justifyContent: 'center' }}>
                {activo && <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: color.lima }} />}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: fuente.negrita, fontSize: 15, color: color.texto }}>{NOMBRE[p.id].titulo}</Text>
                {NOMBRE[p.id].nota && <Text style={[e.nota, { color: color.lima }]}>{NOMBRE[p.id].nota}</Text>}
              </View>
              <Text style={{ fontFamily: fuente.negrita, fontSize: 15, color: color.texto }}>
                {p.precio} <Text style={e.nota}>{NOMBRE[p.id].cada}</Text>
              </Text>
            </Pressable>
          );
        })}
      </View>

      {usuario ? (
        <Boton texto={ocupado === 'comprando' ? 'Abriendo Google Play…' : 'Quiero Premium'} alPresionar={alComprar} />
      ) : (
        <Boton texto="Entra con Google para suscribirte" alPresionar={alEntrar} />
      )}
      {aviso && <Text style={[e.parrafo, aviso.bien && { color: color.lima }]}>{aviso.texto}</Text>}
      <Text style={e.nota}>Se renueva automáticamente. Cancélalo cuando quieras en Google Play.</Text>
      {usuario && (
        <Pressable accessibilityRole="button" onPress={alRestaurar} style={{ minHeight: 44, justifyContent: 'center' }}>
          <Text style={[e.nota, { textDecorationLine: 'underline', fontSize: 14 }]}>{ocupado === 'restaurando' ? 'Revisando…' : '¿Ya pagaste? Restaurar compra'}</Text>
        </Pressable>
      )}
    </View>
  );
}
