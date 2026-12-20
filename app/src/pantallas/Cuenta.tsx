import { useState } from 'react';
import { Linking, Pressable, Text, TextInput, View } from 'react-native';
import { Boton } from '../componentes';
import { momentoLegible } from '../logica/fechas';
import { mensajeDeError, useSesion } from '../nube/contexto';
import { cerrarSesion, eliminarCuenta, enlaceCorreoDisponible, entrarConGoogle, enviarEnlace } from '../nube/sesion';
import { color, e, fuente } from '../tema';

const PERMANENTE_DESDE = Date.parse('2099-01-01T00:00:00Z');

/** Entrar, ver el estado del Premium, cerrar sesión o eliminar la cuenta. */
export function Cuenta() {
  const { usuario, premium, enlace, terminarEnlace, error, setError } = useSesion();
  const [correo, setCorreo] = useState('');
  const [enviado, setEnviado] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [confirmarBorrar, setConfirmarBorrar] = useState(false);

  const hacer = async (accion: () => Promise<void>) => {
    setOcupado(true);
    setError(null);
    try {
      await accion();
    } catch (err) {
      setError(mensajeDeError(err));
    } finally {
      setOcupado(false);
    }
  };

  const campo = (
    <TextInput
      value={correo}
      onChangeText={setCorreo}
      placeholder="tu@correo.com"
      placeholderTextColor={color.secundario}
      autoCapitalize="none"
      autoComplete="email"
      keyboardType="email-address"
      accessibilityLabel="Correo"
      style={{ minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: color.borde, paddingHorizontal: 14, color: color.texto, fontFamily: fuente.texto, fontSize: 16 }}
    />
  );
  const avisoError = error ? <Text style={[e.nota, { color: color.fallo, fontSize: 14 }]}>{error}</Text> : null;
  const privacidad = (
    <Pressable accessibilityRole="link" onPress={() => Linking.openURL('/privacidad')} style={{ minHeight: 44, justifyContent: 'center' }}>
      <Text style={[e.nota, { textDecorationLine: 'underline' }]}>Política de privacidad</Text>
    </Pressable>
  );

  if (usuario === undefined) {
    return <Text style={e.sub}>Cargando…</Text>;
  }

  if (!usuario) {
    return (
      <>
        <Text style={e.h1} accessibilityRole="header">Cuenta</Text>
        <Text style={e.sub}>Entra para ver los picks Premium si tu correo tiene Premium.</Text>
        {avisoError}
        {enlace === 'pide-correo' ? (
          <View style={e.tarjeta}>
            <Text style={e.seccion}>Confirma tu correo</Text>
            <Text style={e.parrafo}>Abriste el enlace en otro navegador. Escribe el mismo correo para terminar de entrar.</Text>
            {campo}
            <Boton texto={ocupado ? 'Entrando…' : 'Entrar'} alPresionar={() => hacer(() => terminarEnlace(correo))} />
          </View>
        ) : (
          <>
            <Boton texto={ocupado ? 'Abriendo…' : 'Entrar con Google'} alPresionar={() => hacer(entrarConGoogle)} />
            {enlaceCorreoDisponible && (
              <View style={e.tarjeta}>
                <Text style={e.seccion}>¿No usas Gmail?</Text>
                <Text style={e.parrafo}>Te mandamos un enlace a tu correo. Ábrelo en este mismo aparato y entras sin contraseña.</Text>
                {enviado ? (
                  <Text style={[e.parrafo, { color: color.lima }]}>Listo: revisa {enviado} (y la carpeta de spam).</Text>
                ) : (
                  <>
                    {campo}
                    <Boton
                      texto={ocupado ? 'Enviando…' : 'Enviarme el enlace'}
                      alPresionar={() => hacer(async () => {
                        await enviarEnlace(correo);
                        setEnviado(correo.trim().toLowerCase());
                      })}
                    />
                  </>
                )}
              </View>
            )}
          </>
        )}
        {privacidad}
      </>
    );
  }

  const estadoPremium = premium.activo
    ? premium.hasta && premium.hasta >= PERMANENTE_DESDE
      ? 'Premium activo, sin vencimiento.'
      : `Premium activo hasta el ${momentoLegible(premium.hasta ?? 0)}.`
    : premium.hasta
      ? `Tu Premium venció el ${momentoLegible(premium.hasta)}.`
      : 'Tu cuenta no tiene Premium.';

  return (
    <>
      <Text style={e.h1} accessibilityRole="header">Cuenta</Text>
      <View style={e.tarjeta}>
        <Text style={e.nota}>Correo</Text>
        <Text style={e.seccion}>{usuario.correo}</Text>
        <Text style={[e.parrafo, premium.activo && { color: color.lima }]}>{estadoPremium}</Text>
        {!usuario.verificado && <Text style={e.nota}>Tu correo no está verificado: Premium necesita un correo verificado.</Text>}
      </View>
      {avisoError}
      <Boton texto="Cerrar sesión" alPresionar={() => hacer(cerrarSesion)} estilo={{ backgroundColor: color.tarjeta, borderWidth: 1, borderColor: color.borde }} />
      {confirmarBorrar ? (
        <View style={[e.tarjeta, { borderColor: color.fallo }]}>
          <Text style={e.seccion}>¿Eliminar tu cuenta?</Text>
          <Text style={e.parrafo}>Se borra tu cuenta de Veredicto. No se puede deshacer.</Text>
          <Boton texto={ocupado ? 'Eliminando…' : 'Sí, eliminar mi cuenta'} alPresionar={() => hacer(eliminarCuenta)} estilo={{ backgroundColor: color.fallo }} />
          <Boton texto="No, volver" alPresionar={() => setConfirmarBorrar(false)} estilo={{ backgroundColor: color.tarjeta, borderWidth: 1, borderColor: color.borde }} />
        </View>
      ) : (
        <Pressable accessibilityRole="button" onPress={() => setConfirmarBorrar(true)} style={{ minHeight: 44, justifyContent: 'center' }}>
          <Text style={[e.nota, { color: color.fallo, fontSize: 14 }]}>Eliminar cuenta</Text>
        </Pressable>
      )}
      {privacidad}
    </>
  );
}
