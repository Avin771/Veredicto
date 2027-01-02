import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { TarjetaCombinada } from '../Combinada';
import { AvisoCuota, Boton, Cifra, EtiquetaEstado, MarcaDeAgua, SinPick, ResumenCerrado, estaCerrado, MarcadorEnVivo, useEnVivo, Planes, JuegoResponsable } from '../componentes';
import { descansoDe } from '../logica/descanso';
import { horaDe } from '../logica/fechas';
import { textoBoton } from '../logica/partido';
import { basquetEnLaManana, premiumDeHoy, type ArchivoPicks, type Pick } from '../logica/picks';
import { color, e, fuente } from '../tema';

interface Props {
  archivo: ArchivoPicks;
  hoy: string;
  alVerPick: (p: Pick) => void;
  /** Web sin Premium: lo que se muestra en lugar de los picks. */
  candado?: ReactNode;
  /** Android: planes de Google Play para suscribirse. */
  compra?: ReactNode;
  /** Web con Premium: el correo tapado que va de marca de agua. */
  marca?: string;
}

export function Premium({ archivo, hoy, alVerPick, candado, marca, compra }: Props) {
  if (candado) {
    return (
      <>
        <Text style={e.h1} accessibilityRole="header">Premium</Text>
        <Text style={e.sub}>Más picks del día, con el mismo análisis.</Text>
        {candado}
        <Planes compra={compra} />
        <JuegoResponsable />
      </>
    );
  }
  if (!archivo.premiumDesbloqueado) {
    return (
      <>
        <Text style={e.h1} accessibilityRole="header">Premium</Text>
        <SinPick texto="Todavía no disponible" detalle="Premium llegará en la versión final." />
      </>
    );
  }

  // Vienen ordenados del más probable al menos probable (hasta 4).
  const picks = premiumDeHoy(archivo.picks, hoy);
  const masProbable = picks.find((p) => !p.combinada);
  const orden = picks.some((p) => p.combinada) ? 'Primero la combinada; después, de mayor a menor probabilidad.' : 'De mayor a menor probabilidad.';
  // El aviso desaparece en cuanto se publican los Premium de básquet.
  const enLaManana = basquetEnLaManana(archivo, hoy) && !picks.some((p) => p.deporte === 'basquet');
  const mismoPartido = picks.length === 2 && picks[0].partido === picks[1].partido && picks[0].inicio === picks[1].inicio;
  return (
    <>
      <Text style={e.h1} accessibilityRole="header">Premium</Text>
      <Text style={e.sub}>{archivo.extras ? orden : `Versión de prueba: desbloqueado. ${orden}`}</Text>
      {picks.length === 0 ? (
        enLaManana ? (
          <SinPick texto="Se publican más tarde en la mañana" detalle="Los picks de básquet (Premium) se publican más tarde en la mañana, cuando las casas abren las líneas de jugadores." />
        ) : (
          <SinPick texto="Hoy no hay picks Premium" detalle={descansoDe(hoy)?.premium ?? 'Los próximos aparecen desde las 00:00.'} />
        )
      ) : (
        // El destacado es siempre el de mayor probabilidad del día: se elige con los datos, nunca a mano.
        picks.map((p) =>
          p.combinada ? (
            <TarjetaCombinada key={p.id} pick={p} alVerPorQue={() => alVerPick(p)} marca={marca} />
          ) : p === masProbable ? (
            <TarjetaDestacada key={p.id} pick={p} alVerPorQue={() => alVerPick(p)} marca={marca} />
          ) : (
            <TarjetaPremium key={p.id} pick={p} alVerPorQue={() => alVerPick(p)} marca={marca} />
          ),
        )
      )}
      {mismoPartido && <Text style={e.nota}>Los 2 picks de hoy son del mismo partido: pueden fallar juntos.</Text>}
      {enLaManana && picks.length > 0 && <Text style={e.nota}>Los picks de básquet (Premium) se publican más tarde en la mañana, cuando las casas abren las líneas de jugadores.</Text>}
      <JuegoResponsable />
    </>
  );
}

/** Tarjeta corta: pick, probabilidad, cuota vista, cuota mínima y "Ver por qué". */
function TarjetaPremium({ pick: p, alVerPorQue, marca }: { pick: Pick; alVerPorQue: () => void; marca?: string }) {
  const vivo = useEnVivo(p);
  return (
    <View style={e.tarjeta}>
      {marca ? <MarcaDeAgua texto={marca} /> : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text style={[e.etiqueta, { flex: 1 }]}>{p.competicion} · {horaDe(p.inicio)}</Text>
        {p.estado === 'anulado' && <EtiquetaEstado estado={p.estado} />}
      </View>
      <Text style={{ fontFamily: fuente.negrita, fontSize: 19, lineHeight: 27, color: color.texto }}>{p.pick}</Text>
      <Text style={[e.nota, { fontSize: 13 }]}>{p.partido}</Text>
      {estaCerrado(p) ? (
        <ResumenCerrado pick={p} />
      ) : (
        <>
          <MarcadorEnVivo pick={p} vivo={vivo} />
          <View style={e.fila}>
            <Cifra valor={`${p.probabilidad}%`} texto="Probabilidad" destacada />
            <Cifra valor={p.cuotaVista.toFixed(2)} texto="Cuota vista" />
            <Cifra valor={p.cuotaMinima.toFixed(2)} texto="Cuota mínima" />
          </View>
          <AvisoCuota pick={p} />
        </>
      )}
      <Boton texto={textoBoton(p, vivo)} alPresionar={alVerPorQue} contorno={estaCerrado(p)} />
    </View>
  );
}

/** La misma tarjeta, resaltada en lima: el más probable del día. */
function TarjetaDestacada({ pick: p, alVerPorQue, marca }: { pick: Pick; alVerPorQue: () => void; marca?: string }) {
  const vivo = useEnVivo(p);
  const oscuro = color.sobreLima;
  const cifra = (valor: string, texto: string) => (
    <View style={{ flex: 1, gap: 2 }}>
      <Text style={{ fontFamily: fuente.titulo, fontSize: 26, lineHeight: 32, color: oscuro }}>{valor}</Text>
      <Text style={{ fontFamily: fuente.texto, fontSize: 12, lineHeight: 16, color: oscuro }}>{texto}</Text>
    </View>
  );
  return (
    <View
      style={[
        e.tarjeta,
        { backgroundColor: color.lima, borderColor: color.lima, gap: 7, paddingVertical: 14, boxShadow: '0 0 28px rgba(198,242,78,0.45)' },
      ]}
    >
      {marca ? <MarcaDeAgua texto={marca} tinta="rgba(15,23,34,0.12)" /> : null}
      <View style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: color.fondo, borderRadius: 999, paddingVertical: 5, paddingHorizontal: 12 }}>
        <Svg width={12} height={12} viewBox="0 0 24 24">
          <Path d="M12 2l3 7 7 .6-5.3 4.6L18.3 21 12 17.3 5.7 21l1.6-6.8L2 9.6 9 9z" fill={color.lima} />
        </Svg>
        <Text style={{ fontFamily: fuente.negrita, fontSize: 12, color: color.lima }}>EL MÁS PROBABLE DEL DÍA</Text>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text style={[e.etiqueta, { flex: 1, color: oscuro }]}>{p.competicion} · {horaDe(p.inicio)}</Text>
        {p.estado === 'anulado' && <EtiquetaEstado estado={p.estado} tinta={oscuro} />}
      </View>
      <Text style={{ fontFamily: fuente.negrita, fontSize: 22, lineHeight: 30, color: oscuro }}>{p.pick}</Text>
      <Text style={[e.nota, { fontSize: 13, color: oscuro }]}>{p.partido}</Text>
      {estaCerrado(p) ? (
        <ResumenCerrado pick={p} tinta={oscuro} />
      ) : (
        <>
          <MarcadorEnVivo pick={p} vivo={vivo} tinta={oscuro} />
          <View style={e.fila}>
            {cifra(`${p.probabilidad}%`, 'Probabilidad')}
            {cifra(p.cuotaVista.toFixed(2), 'Cuota vista')}
            {cifra(p.cuotaMinima.toFixed(2), 'Cuota mínima')}
          </View>
          <AvisoCuota pick={p} tinta={oscuro} />
        </>
      )}
      <Pressable
        accessibilityRole="button"
        onPress={alVerPorQue}
        style={({ pressed }) => [e.boton, { minHeight: 44, backgroundColor: color.fondo }, pressed && e.presionado]}
      >
        <Text style={[e.botonTexto, { color: color.lima }]}>{textoBoton(p, vivo)}</Text>
      </Pressable>
    </View>
  );
}
