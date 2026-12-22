import { useEffect, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { Boton, EnlacePrivacidad, JuegoResponsable } from '../componentes';
import { momentoLegible } from '../logica/fechas';
import { mensajeDeError, useSesion } from '../nube/contexto';
import { cerrarSesion, eliminarCuenta, enlaceCorreoDisponible, entrarConGoogle, enviarEnlace, esAdministrador, esIphone, instalada } from '../nube/sesion';
import { Desarrollador } from './Desarrollador';
import { administrar, comprasDisponibles } from '../compras';
import { textoDelPlan } from '../logica/activado';
import { avisosDisponibles } from '../avisos';
import { AjustesAvisos } from './AjustesAvisos';
import { color, e, fuente } from '../tema';

const PERMANENTE_DESDE = Date.parse('2099-01-01T00:00:00Z');

/** Entrar, ver el estado del Premium, cerrar sesión o borrar la cuenta. */
export function Cuenta({ alMarcar }: { alMarcar?: () => void }) {
  const { usuario, premium, enlace, terminarEnlace, error, setError } = useSesion();
  const [admin, setAdmin] = useState(false);
  const [desarrollador, setDesarrollador] = useState(false);
  useEffect(() => {
    let vivo = true;
    esAdministrador(usuario ?? null).then((a) => vivo && setAdmin(a));
    return () => {
      vivo = false;
    };
  }, [usuario]);
  const [correo, setCorreo] = useState('');
  const [enviado, setEnviado] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [confirmarBorrar, setConfirmarBorrar] = useState(false);
  const [pegado, setPegado] = useState('');
  const [copiado, setCopiado] = useState(false);
  // En iPhone, el ícono del inicio y Safari guardan la sesión por separado.
  const enIphone = enlaceCorreoDisponible && esIphone();
  const iphoneSafari = enlaceCorreoDisponible && esIphone() && !instalada();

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
  const privacidad = <EnlacePrivacidad />;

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
            {iphoneSafari && (
              <View style={{ gap: 8, paddingTop: 6 }}>
                <Text style={e.seccion}>¿Usas Veredicto desde el ícono del inicio?</Text>
                <Text style={e.parrafo}>No entres aquí: copia el enlace, abre Veredicto desde el ícono y pégalo en Cuenta. Así la sesión queda guardada en el ícono.</Text>
                <Boton
                  contorno
                  texto={copiado ? 'Enlace copiado ✓' : 'Copiar enlace'}
                  alPresionar={() => hacer(async () => {
                    await navigator.clipboard.writeText(location.href);
                    setCopiado(true);
                  })}
                />
              </View>
            )}
          </View>
        ) : (
          <>
            <Boton texto={ocupado ? 'Abriendo…' : 'Entrar con Google'} alPresionar={() => hacer(entrarConGoogle)} />
            {!enlaceCorreoDisponible && (
              <Text style={e.nota}>¿Tu Premium está en un correo que no es de Google? Entra en veredicto.web.app con el enlace al correo.</Text>
            )}
            {enlaceCorreoDisponible && (
              <View style={e.tarjeta}>
                <Text style={e.seccion}>¿No usas Gmail?</Text>
                <Text style={e.parrafo}>Te mandamos un enlace a tu correo. Ábrelo en este mismo aparato y entras sin contraseña.</Text>
                {enviado ? (
                  <Text style={[e.parrafo, { color: color.lima }]}>Listo: revisa {enviado} (y la carpeta de spam).</Text>
                ) : null}
                {enIphone ? (
                  <>
                    <Text style={e.parrafo}>¿Ya te llegó? En el iPhone, el enlace puede abrirse en otro navegador (el de Gmail, por ejemplo) y la sesión queda allá. Para entrar aquí: en el correo, mantén presionado el enlace, toca Copiar y pégalo abajo.</Text>
                    <TextInput
                      value={pegado}
                      onChangeText={setPegado}
                      placeholder="Pega aquí el enlace"
                      placeholderTextColor={color.secundario}
                      autoCapitalize="none"
                      accessibilityLabel="Enlace del correo"
                      style={{ minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: color.borde, paddingHorizontal: 14, color: color.texto, fontFamily: fuente.texto, fontSize: 16 }}
                    />
                    <Boton texto={ocupado ? 'Entrando…' : 'Entrar con el enlace'} alPresionar={() => hacer(() => terminarEnlace('', pegado))} />
                  </>
                ) : null}
                {enviado ? null : (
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

  if (admin && desarrollador) return <Desarrollador alVolver={() => setDesarrollador(false)} alCambiar={alMarcar} />;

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
        {premium.activo && premium.tipo === 'play' && <Text style={e.nota}>{textoDelPlan(premium)}</Text>}
        {!usuario.verificado && <Text style={e.nota}>Tu correo no está verificado: Premium necesita un correo verificado.</Text>}
        {comprasDisponibles && premium.tipo === 'play' && (
          <Boton texto="Administrar suscripción en Google Play" alPresionar={administrar} contorno />
        )}
      </View>
      {avisosDisponibles && <AjustesAvisos correo={usuario.correo} />}
      {admin && (
        <Pressable
          accessibilityRole="button"
          onPress={() => setDesarrollador(true)}
          style={({ pressed }) => [e.tarjeta, { flexDirection: 'row', alignItems: 'center', gap: 12, borderColor: color.lima }, pressed && { opacity: 0.8 }]}
        >
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={e.seccion}>Opciones de desarrollador</Text>
            <Text style={e.parrafo}>Marcar resultados y activar Premium.</Text>
          </View>
          <Text style={{ fontFamily: fuente.titulo, fontSize: 24, color: color.lima }}>›</Text>
        </Pressable>
      )}
      {avisoError}
      <Boton texto="Cerrar sesión" alPresionar={() => hacer(cerrarSesion)} contorno />
      {confirmarBorrar ? (
        <View style={[e.tarjeta, { borderColor: color.fallo }]}>
          <Text style={e.seccion}>¿Borrar tu cuenta?</Text>
          <Text style={e.parrafo}>
            Se borran tu cuenta de Veredicto y tu registro de Premium.{premium.activo ? ' Perderás el Premium que tienes ahora.' : ''} No se puede deshacer.
            {premium.tipo === 'play' ? ' Borrar la cuenta no cancela el cobro: cancela también la suscripción en Google Play.' : ''}
          </Text>
          <Boton texto={ocupado ? 'Borrando…' : 'Sí, borrar mi cuenta'} alPresionar={() => hacer(eliminarCuenta)} estilo={{ backgroundColor: color.fallo }} />
          <Boton texto="No, volver" alPresionar={() => setConfirmarBorrar(false)} contorno />
        </View>
      ) : (
        <Pressable accessibilityRole="button" onPress={() => setConfirmarBorrar(true)} style={{ minHeight: 44, justifyContent: 'center' }}>
          <Text style={[e.nota, { color: color.fallo, fontSize: 14 }]}>Borrar mi cuenta</Text>
        </Pressable>
      )}
      <JuegoResponsable />
    </>
  );
}
