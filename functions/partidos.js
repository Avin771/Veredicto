// Seguimiento de los partidos de los picks: qué avisar y cuándo marcar en cada revisión (en juego: cada 5 segundos en NHL, NBA y NFL y cada 20 en fútbol).
// Todo aquí es "puro" (sin internet ni base de datos) para poder probarlo.
import { comoVa, decidir, enPuntos, equipos } from './app-logica.js';

/** Antes del final, un pick se marca si lleva este tiempo decidido (por si el VAR anula el gol). */
export const CONFIRMA_MS = 35_000;
/** En hockey basta con verlo dos veces seguidas: si después anulan el gol, se corrige solo. */
export const CONFIRMA_HOCKEY_MS = 4_000;

/** Día de hoy en Ecuador (UTC-5): "2026-12-21". */
export const diaEcuador = (ms) => new Date(ms - 5 * 3600_000).toISOString().slice(0, 10);

/** ¿Se sigue el partido? Desde 10 min antes del inicio hasta 5 h después. */
export function enVentana(p, ahora) {
  const i = Date.parse(`${p.inicio}:00-05:00`);
  return ahora >= i - 10 * 60_000 && ahora <= i + 5 * 3600_000;
}

/** ¿Este pick necesita las estadísticas del partido (córners, remates o tarjetas)? */
export const necesitaEstadisticas = (p) => /c[oó]rner|remate|tarjeta/i.test(p.pick);

/**
 * Córners, remates y tarjetas de cada equipo, del resumen de ESPN. Lo que ESPN no dé, no sale (y el pick lo marca Iván).
 * Las tarjetas vienen en las estadísticas y en la lista de jugadas, y no siempre coinciden:
 * "min" es la cuenta más baja (cada tarjeta vale 1) y "max" la más alta, con las rojas valiendo 2.
 */
export function leerConteos(resumen, idLocal) {
  const equipos = resumen?.boxscore?.teams ?? [];
  const local = equipos.find((t) => t.team?.id === idLocal);
  const visita = equipos.find((t) => t.team?.id && t.team.id !== idLocal);
  if (!local || !visita) return {};
  const n = (t, nombre) => Number(t.statistics?.find((x) => x.name === nombre)?.displayValue ?? NaN);
  const dato = (f) => {
    const [a, b] = [f(local), f(visita)];
    return Number.isFinite(a) && Number.isFinite(b) ? { local: a, visita: b } : undefined;
  };
  const jugadas = (t, tipo) => (resumen.keyEvents ?? []).filter((k) => k.team?.id === t.team.id && tipo.test(k.type?.type ?? '')).length;
  const enTabla = (t) => n(t, 'yellowCards') + n(t, 'redCards');
  const enJugadas = (t) => jugadas(t, /yellow-card|red-card/);
  const rojas = (t) => Math.max(n(t, 'redCards'), jugadas(t, /red-card/));
  const min = dato((t) => Math.min(enTabla(t), enJugadas(t)));
  const max = dato((t) => Math.max(enTabla(t), enJugadas(t)) + rojas(t));
  const corners = dato((t) => n(t, 'wonCorners'));
  const remates = dato((t) => n(t, 'totalShots'));
  // En ligas pequeñas ESPN pone 0 en todo cuando no lo sabe: sin ningún córner ni remate, es que no hay dato.
  const vacio = !(corners?.local || corners?.visita || remates?.local || remates?.visita);
  return { corners: vacio ? undefined : corners, remates: vacio ? undefined : remates, tarjetas: min && max ? { min, max } : undefined };
}

/**
 * Un paso del seguimiento de un pick.
 * - seg: lo guardado de la revisión anterior ({ fase, marcador, inicioAvisado, pendiente, adelantado, cerrado }).
 * - vivo: lo que dice ESPN ahora (fase, marcador, reloj, ...), más córners/remates si hacen falta.
 * Devuelve { seg, avisos: [{ tipo, ... }], marca: { estado, marcador } | null }.
 */
export function paso(p, vivo, seg = {}, ahora = Date.now()) {
  // En básquet y NFL el marcador cambia a cada rato y no avisa nada: no se guarda en juego (ahorra escrituras).
  const nuevo = { ...seg, fase: vivo.fase, ...(enPuntos(p) && vivo.fase === 'jugando' ? {} : { marcador: vivo.marcador }) };
  const avisos = [];
  let marca = null;
  const confirma = p.deporte === 'hockey' ? CONFIRMA_HOCKEY_MS : CONFIRMA_MS;
  const deGoles = p.deporte === 'futbol' || p.deporte === 'hockey';

  // Empezó el partido (una sola vez; si ya iba más de 20 minutos cuando lo vimos, no se avisa tarde).
  if (vivo.fase === 'jugando' && !seg.inicioAvisado) {
    nuevo.inicioAvisado = true;
    if (seg.fase === 'antes') avisos.push({ tipo: 'inicio' });
  }

  // Gol (fútbol y NHL): el marcador subió respecto a la revisión anterior.
  if (deGoles && seg.marcador && vivo.fase !== 'antes') {
    const antes = seg.marcador.local + seg.marcador.visita;
    const total = vivo.marcador.local + vivo.marcador.visita;
    if (total > antes) {
      const quien = vivo.marcador.local > seg.marcador.local && vivo.marcador.visita > seg.marcador.visita ? null : vivo.marcador.local > seg.marcador.local ? 'local' : 'visita';
      avisos.push({ tipo: 'gol', quien });
    } else if (total < antes && p.estado === 'pendiente') {
      // Si el pick ya estaba marcado, el aviso sale al corregirlo (más abajo).
      avisos.push({ tipo: 'gol', anulado: true });
    }
  }

  // Ya marcado antes del final (por ejemplo, el 3.er gol en "Más de 2.5").
  if (p.estado !== 'pendiente') {
    if (seg.adelantado && !seg.cerrado && !vivo.suspendido) {
      const d = decidir({ ...p, estado: 'pendiente' }, vivo);
      const cambio = d?.estado !== p.estado;
      // Solo se corrige si el marcador bajó (gol anulado), no porque falte un dato.
      const con = seg.marcadoCon;
      const anulado = Boolean(con) && (vivo.marcador.local < con.local || vivo.marcador.visita < con.visita);
      if (vivo.fase === 'final') {
        // Al terminar, se pone el marcador final (y el resultado correcto, si un gol se anuló al final).
        // En córners y tarjetas manda la cuenta final de ESPN, que a veces corrige la de en vivo.
        const corrige = (anulado || d?.conteo !== undefined) && cambio && d;
        const conteo = d?.conteo !== undefined ? { conteo: d.conteo } : {};
        marca = corrige ? { estado: d.estado, marcador: d.marcador, ...conteo, antes: p.estado } : { estado: p.estado, marcador: vivo.marcador, ...(cambio ? {} : conteo), soloMarcador: true };
        if (corrige) avisos.push({ tipo: 'resultado', estado: d.estado });
        nuevo.cerrado = true;
      } else if (anulado && cambio) {
        const desde = seg.anuladoDesde ?? ahora;
        nuevo.anuladoDesde = desde;
        if (ahora - desde >= confirma) {
          marca = { estado: 'pendiente', antes: p.estado };
          Object.assign(nuevo, { adelantado: false, marcadoCon: null, anuladoDesde: null, pendiente: null });
          avisos.push({ tipo: 'resultado', estado: 'pendiente' });
        }
      } else {
        nuevo.anuladoDesde = null;
      }
    }
    return { seg: nuevo, avisos, marca };
  }

  // Marca automática.
  const d = decidir(p, vivo);
  if (!d) {
    nuevo.pendiente = null;
  } else if (!d.adelantado || (seg.pendiente?.estado === d.estado && ahora - (seg.pendiente.desde ?? ahora) >= confirma)) {
    // Al final se marca enseguida; antes del final, solo si lleva un rato decidido (por el VAR).
    marca = { estado: d.estado, marcador: d.marcador, ...(d.conteo !== undefined ? { conteo: d.conteo } : {}) };
    nuevo.pendiente = null;
    nuevo.adelantado = d.adelantado;
    nuevo.marcadoCon = vivo.marcador;
    nuevo.cerrado = !d.adelantado;
    avisos.push({ tipo: 'resultado', estado: d.estado });
  } else {
    nuevo.pendiente = { estado: d.estado, desde: seg.pendiente?.estado === d.estado ? seg.pendiente.desde ?? ahora : ahora };
  }
  return { seg: nuevo, avisos, marca };
}

const corto = (n) => n.replace(/\s+(FC|CF|SC)$/i, '');

/** Título y texto de cada aviso. */
export function textoDelAviso(aviso, p, vivo) {
  const [l, v] = equipos(p.partido).map(corto);
  const m = vivo.marcador;
  const marcador = `${l} ${m.local}-${m.visita} ${v}`;
  if (aviso.tipo === 'inicio') return { titulo: `Empezó ${l} vs ${v}`, cuerpo: `Tu pick: ${p.pick}` };
  if (aviso.tipo === 'gol') {
    if (aviso.anulado) return { titulo: `Gol anulado: ${marcador}`, cuerpo: `Tu pick: ${p.pick}` };
    const icono = p.deporte === 'hockey' ? '🏒' : '⚽';
    const avance = comoVa(p, m, vivo.fase);
    const quien = aviso.quien === 'local' ? ` de ${l}` : aviso.quien === 'visita' ? ` de ${v}` : '';
    return {
      titulo: `${icono} ¡Gol${quien}! ${marcador}`,
      cuerpo: [vivo.reloj, `Tu pick: ${p.pick}`, avance?.texto].filter(Boolean).join(' · '),
    };
  }
  if (aviso.tipo === 'resultado') {
    if (aviso.estado === 'pendiente') return { titulo: `${enPuntos(p) ? 'Corrigieron el marcador' : 'Gol anulado'}: ${marcador}`, cuerpo: `Tu pick sigue en juego: ${p.pick}` };
    return aviso.estado === 'acertado'
      ? { titulo: 'Tu pick acertó ✅', cuerpo: `${l} vs ${v} · ${p.pick} · ${m.local}-${m.visita}` }
      : { titulo: 'Tu pick falló', cuerpo: `${l} vs ${v} · ${p.pick} · ${m.local}-${m.visita}` };
  }
  return null;
}

/**
 * Aviso cuando termina uno de los picks de una combinada. "antes" y "despues": la combinada entera.
 * Si ya había fallado, no se avisa más.
 */
export function textoDeCombinada(s, vivo, antes, despues) {
  if (antes.estado === 'fallado') return null;
  const [l, v] = equipos(s.partido).map(corto);
  const detalle = `${l} ${vivo.marcador.local}-${vivo.marcador.visita} ${v} · ${s.pick}`;
  if (despues.estado === 'acertado') return { titulo: 'Tu combinada acertó ✅', cuerpo: `Se cumplieron los ${despues.combinada.selecciones.length} picks · ${detalle}` };
  if (despues.estado === 'fallado') return { titulo: 'Tu combinada falló', cuerpo: detalle };
  const van = despues.combinada.selecciones.filter((x) => x.estado === 'acertado').length;
  return { titulo: `Combinada: ${van} de ${despues.combinada.selecciones.length} ✅`, cuerpo: detalle };
}

/** Texto de "Ya salieron los picks de hoy" para quien es Premium o no. */
export function textoPicksDelDia(gratis, premium, esPremium) {
  const lista = esPremium ? [...gratis, ...premium] : gratis;
  if (!lista.length) return null;
  const mejor = Math.max(...lista.map((p) => p.probabilidad));
  const n = lista.length;
  return {
    titulo: 'Ya salieron los picks de hoy',
    cuerpo: esPremium ? `${n} ${n === 1 ? 'pick' : 'picks'} · el más probable al ${mejor}%` : `${n} ${n === 1 ? 'pick gratis' : 'picks gratis'} · el más probable al ${mejor}%`,
  };
}

/** Saludo de Año Nuevo (31/12/2026 desde las 23:30, hora de Ecuador). Fuera de esa media hora no hay saludo. */
export function saludoAnoNuevo(ahora) {
  if (ahora < Date.parse('2026-12-31T23:30:00-05:00') || ahora >= Date.parse('2027-01-01T00:00:00-05:00')) return null;
  return {
    titulo: '¡Feliz Año Nuevo! 🎉',
    cuerpo: 'Gracias por acompañarnos este año. Que el 2027 venga lleno de aciertos. Un abrazo del equipo de Veredicto.',
  };
}

/**
 * ¿Esta persona ve este pick? Gratis: todos. Premium: quien tiene Premium,
 * o el pick extra del día para quien vio el video.
 */
export function loVe(pick, persona) {
  if (pick.tipo === 'gratis') return true;
  return persona.premium || (pick.esExtra && persona.extra === pick.dia);
}
