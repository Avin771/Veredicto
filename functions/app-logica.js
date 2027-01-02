// Generado desde app/src/logica/servidor.ts con npm run preparar. No editar a mano.

// ../app/src/logica/combinada.ts
function pickDeSeleccion(p, k) {
  const { cuota, ...s } = p.combinada.selecciones[k];
  return {
    ...s,
    id: `${p.id}-s${k + 1}`,
    tipo: p.tipo,
    probabilidad: 0,
    cuotaVista: cuota ?? 0,
    cuotaMinima: 0,
    porQue: [],
    aTenerEnCuenta: [],
    estado: s.estado ?? "pendiente"
  };
}
function estadoDeCombinada(selecciones) {
  if (selecciones.some((s) => s.estado === "fallado")) return "fallado";
  return selecciones.every((s) => s.estado === "acertado") ? "acertado" : "pendiente";
}
function resultadoDeCombinada(selecciones) {
  return selecciones.filter((s) => s.marcador).map((s) => `${s.partido} ${s.marcador.local}-${s.marcador.visita}`).join(" \xB7 ");
}

// ../app/src/logica/picks.ts
function equipos(partido) {
  const [a, ...resto] = partido.split(/\s+vs\.?\s+/i);
  return [a.trim(), resto.join(" vs ").trim()];
}
function textoDelMarcador(pick, m) {
  const base = `Termin\xF3 ${m.local}-${m.visita}`;
  return /goles/i.test(pick) ? `${base} \xB7 ${m.local + m.visita} goles` : base;
}

// ../app/src/logica/decision.ts
var sinTildes = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
var enPuntos = (p) => p.deporte === "basquet" || p.deporte === "americano";
function reglaDe(p) {
  const puntos = /^(Más|Mas|Menos) de (\d+(?:[.,]\d+)?) puntos$/i.exec(p.pick.trim());
  if (enPuntos(p) && puntos && (!p.regla || p.regla.tipo === "otro")) {
    return { ...p.regla, tipo: "total_goles", lado: /^menos/i.test(puntos[1]) ? "menos" : "mas", linea: Number(puntos[2].replace(",", ".")) };
  }
  if (p.regla) return p.regla;
  const goles = /^(Más|Menos) de (\d+(?:\.\d+)?) goles$/i.exec(p.pick.trim());
  if (goles) return { tipo: "total_goles", lado: goles[1].toLowerCase().startsWith("m\xE1s") || goles[1].toLowerCase() === "mas" ? "mas" : "menos", linea: Number(goles[2]) };
  const gana = /^(.+?) gana\b/i.exec(p.pick.trim());
  if (gana) {
    const [l, v] = equipos(p.partido).map((x) => sinTildes(x).toLowerCase());
    const quien = sinTildes(gana[1]).toLowerCase();
    if (l.startsWith(quien) || quien.startsWith(l.split(" ")[0])) return { tipo: "ganador", equipo: "local" };
    if (v.startsWith(quien) || quien.startsWith(v.split(" ")[0])) return { tipo: "ganador", equipo: "visita" };
  }
  return null;
}
var plano = (t) => sinTildes(t).toLowerCase();
var ALIAS = {
  filadelfia: "philadelphia",
  "nueva york": "new york",
  "nueva jersey": "new jersey",
  "san luis": "st louis",
  montreal: "montreal",
  "los angeles": "los angeles",
  "las vegas": "vegas",
  "bayern munich": "bayern",
  "inter de milan": "inter",
  milan: "milan"
};
var conAlias = (t) => {
  let x = plano(t);
  for (const [es, en] of Object.entries(ALIAS)) x = x.replace(new RegExp(`\\b${es}\\b`, "g"), en);
  return x;
};
var palabras = (t) => plano(t).replace(/[^a-z0-9 ]/g, " ").split(" ").filter((w) => w.length >= 3 && !["club", "the", "real"].includes(w));
function equipoDe(p, nombre) {
  const [l, v] = p.local && p.visita ? [p.local, p.visita] : equipos(p.partido);
  const n = conAlias(nombre).replace(/\(.*?\)/g, "").trim();
  const empieza = (equipo) => plano(equipo).startsWith(n) || n.startsWith(plano(equipo).split(" ")[0]);
  const comunes = (equipo) => palabras(equipo).filter((w) => palabras(n).includes(w)).length;
  const pl = (empieza(l) ? 2 : 0) + comunes(l);
  const pv = (empieza(v) ? 2 : 0) + comunes(v);
  if (pl === pv) return null;
  return pl > pv ? "local" : "visita";
}
function lineaDeConteo(p) {
  const m = /^(?:(.+?)(?::| marca)\s*)?(más|mas|menos) de (\d+(?:[.,]\d+)?) (córners|corners|remates|tarjetas)(?: propios| propias)?(?: totales| en total)?$/i.exec(p.pick.trim());
  if (!m) return null;
  const equipo = m[1] ? equipoDe(p, m[1]) : null;
  if (m[1] && !equipo) return null;
  const que = plano(m[4]);
  return {
    que: que === "corners" ? "c\xF3rners" : que === "remates" ? "remates" : "tarjetas",
    equipo,
    nombre: m[1]?.trim() ?? "",
    lado: plano(m[2]) === "mas" ? "mas" : "menos",
    linea: Number(m[3].replace(",", "."))
  };
}
function lineaDeEquipo(p) {
  if (p.combinada) return null;
  const m = /^(.+?):\s*(más|mas|menos) de (\d+(?:[.,]\d+)?) (goles|puntos)$/i.exec(p.pick.trim());
  if (!m) return null;
  const equipo = equipoDe(p, m[1]);
  if (!equipo) return null;
  const unidad = m[4].toLowerCase();
  if (unidad === "puntos") {
    const [l, v] = p.local && p.visita ? [p.local, p.visita] : equipos(p.partido);
    const suyas = palabras(equipo === "local" ? l : v);
    const dichas = palabras(conAlias(m[1]));
    if (!dichas.length || !dichas.every((w) => suyas.includes(w))) return null;
  }
  return { equipo, nombre: m[1].trim(), lado: plano(m[2]) === "mas" ? "mas" : "menos", linea: Number(m[3].replace(",", ".")), unidad };
}

// ../app/src/logica/automatico.ts
var sinTildes2 = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
var lado = (t) => sinTildes2(t).startsWith("mas") ? "mas" : "menos";
function linea(valor, l, x, final) {
  if (valor > x) return { estado: l === "mas" ? "acertado" : "fallado", adelantado: !final };
  if (final) return { estado: l === "mas" ? "fallado" : "acertado", adelantado: false };
  return null;
}
var cuentaProrroga = (p) => typeof p.regla?.incluye_prorroga === "boolean" ? p.regla.incluye_prorroga : /(con|incluye|incluida|incl\.?) pr[oó]rroga/i.test(p.pick) || !/sin pr[oó]rroga/i.test(p.pick) && p.deporte !== "futbol";
function decidir(p, m) {
  if (p.combinada) return null;
  if (p.estado !== "pendiente" || m.suspendido || m.fase === "antes") return null;
  const final = m.fase === "final";
  let marcador = m.marcador;
  if (!cuentaProrroga(p) && m.prorroga) {
    if (!m.reglamentario) return null;
    marcador = m.reglamentario;
  }
  const finalEfectivo = final || !cuentaProrroga(p) && Boolean(m.prorroga) && Boolean(m.reglamentario);
  const r = (x) => x ? { ...x, marcador } : null;
  const texto = p.pick.replace(/\s*\((con|sin|incluye|incluida|incl\.?) pr[oó]rroga\)/i, "").replace(/\s+(totales|en total)$/i, "").trim();
  const total = marcador.local + marcador.visita;
  const regla = reglaDe({ ...p, pick: texto });
  if (regla?.tipo === "total_goles" && typeof regla.linea === "number") return r(linea(total, regla.lado === "menos" ? "menos" : "mas", regla.linea, finalEfectivo));
  const totalTexto = /^(Más|Mas|Menos) de (\d+(?:[.,]\d+)?) (goles|puntos)$/i.exec(texto);
  if (totalTexto) return r(linea(total, lado(totalTexto[1]), Number(totalTexto[2].replace(",", ".")), finalEfectivo));
  if (regla?.tipo === "ganador" && (regla.equipo === "local" || regla.equipo === "visita")) {
    if (!finalEfectivo) return null;
    const nuestro = regla.equipo === "local" ? marcador.local : marcador.visita;
    const otro = regla.equipo === "local" ? marcador.visita : marcador.local;
    if (nuestro === otro && p.deporte !== "futbol") return null;
    return r({ estado: nuestro > otro ? "acertado" : "fallado", adelantado: false });
  }
  const gana = /^Gana (.+)$/i.exec(texto) ?? /^(.+?) gana$/i.exec(texto);
  if (gana) {
    const eq = equipoDe(p, gana[1]);
    if (!eq || !finalEfectivo) return null;
    const nuestro = eq === "local" ? marcador.local : marcador.visita;
    const otro = eq === "local" ? marcador.visita : marcador.local;
    if (nuestro === otro && p.deporte !== "futbol") return null;
    return r({ estado: nuestro > otro ? "acertado" : "fallado", adelantado: false });
  }
  const ambos = /^Ambos equipos marcan(?::?\s*(Sí|Si|No))?$/i.exec(texto);
  const reglaAmbos = p.regla?.tipo === "ambos_marcan";
  if (ambos || reglaAmbos) {
    const valor = p.regla?.valor;
    const si = reglaAmbos && typeof valor === "boolean" ? valor : !ambos?.[1] || sinTildes2(ambos[1]) === "si";
    const marcaron = marcador.local > 0 && marcador.visita > 0;
    if (marcaron) return r({ estado: si ? "acertado" : "fallado", adelantado: !finalEfectivo });
    if (finalEfectivo) return r({ estado: si ? "fallado" : "acertado", adelantado: false });
    return null;
  }
  const puntos = lineaDeEquipo({ ...p, pick: texto });
  if (puntos?.unidad === "puntos") return r(linea(marcador[puntos.equipo], puntos.lado, puntos.linea, finalEfectivo));
  const deEquipo = /^(.+?)(?::| marca)\s*(más|mas|menos) de (\d+(?:[.,]\d+)?) goles$/i.exec(texto);
  if (deEquipo) {
    const eq = equipoDe(p, deEquipo[1]);
    return eq && r(linea(marcador[eq], lado(deEquipo[2]), Number(deEquipo[3].replace(",", ".")), finalEfectivo));
  }
  const cuenta = lineaDeConteo({ ...p, pick: texto });
  if (cuenta) {
    if (m.prorroga) return null;
    const suma = (x2) => cuenta.equipo ? x2[cuenta.equipo] : x2.local + x2.visita;
    const fuente = cuenta.que === "c\xF3rners" ? m.corners : m.remates;
    if (cuenta.que !== "tarjetas") {
      const x2 = fuente && linea(suma(fuente), cuenta.lado, cuenta.linea, final);
      return x2 ? { ...x2, marcador, conteo: suma(fuente) } : null;
    }
    if (!m.tarjetas) return null;
    const x = linea(suma(m.tarjetas.min), cuenta.lado, cuenta.linea, final);
    const y = linea(suma(m.tarjetas.max), cuenta.lado, cuenta.linea, final);
    return x && y && x.estado === y.estado ? { ...x, marcador, conteo: suma(m.tarjetas.min) } : null;
  }
  const porGoles = /^(.+?) gana por (\d+) (goles?|puntos?) o más$/i.exec(texto);
  if (porGoles) {
    const eq = equipoDe(p, porGoles[1]);
    if (!eq || !finalEfectivo) return null;
    const dif = eq === "local" ? marcador.local - marcador.visita : marcador.visita - marcador.local;
    return r({ estado: dif >= Number(porGoles[2]) ? "acertado" : "fallado", adelantado: false });
  }
  const hand = /^(.+?):\s*h[aá]ndicap\s*([+-]?\d+(?:[.,]\d+)?)$/i.exec(texto);
  if (hand) {
    const eq = equipoDe(p, hand[1]);
    if (!eq || !finalEfectivo) return null;
    const h = Number(hand[2].replace(",", "."));
    const dif = (eq === "local" ? marcador.local - marcador.visita : marcador.visita - marcador.local) + h;
    if (dif === 0) return null;
    return r({ estado: dif > 0 ? "acertado" : "fallado", adelantado: false });
  }
  return null;
}

// ../app/src/logica/envivo.ts
var LIGAS = {
  NHL: "hockey/nhl",
  NBA: "basketball/nba",
  NFL: "football/nfl",
  "Premier League": "soccer/eng.1",
  Championship: "soccer/eng.2",
  LaLiga: "soccer/esp.1",
  "LaLiga 2": "soccer/esp.2",
  "Serie A": "soccer/ita.1",
  Bundesliga: "soccer/ger.1",
  "2. Bundesliga": "soccer/ger.2",
  "Ligue 1": "soccer/fra.1",
  "Liga de Portugal": "soccer/por.1",
  "Liga Saud\xED": "soccer/ksa.1",
  "Superliga turca": "soccer/tur.1",
  "A-League": "soccer/aus.1",
  Champions: "soccer/uefa.champions",
  "Supercopa de Italia": "soccer/ita.super_cup",
  "Europa League": "soccer/uefa.europa",
  "Conference League": "soccer/uefa.europa.conf"
};
function rutaEspn(p) {
  if (p.combinada) return null;
  if (p.ligaEspn) {
    if (p.ligaEspn === "nhl") return "hockey/nhl";
    if (p.ligaEspn === "nba") return "basketball/nba";
    if (p.ligaEspn === "nfl") return "football/nfl";
    return `soccer/${p.ligaEspn}`;
  }
  return LIGAS[p.competicion] ?? null;
}
var inicioMs = (p) => Date.parse(`${p.inicio}:00-05:00`);
var limpio = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(" ").filter((w) => w.length >= 3 && !["club", "the"].includes(w));
function parecido(nuestro, deEllos) {
  const a = new Set(limpio(nuestro));
  let mejor = 0;
  for (const n of deEllos) mejor = Math.max(mejor, limpio(n).filter((w) => a.has(w)).length);
  return mejor;
}
function leerEvento(p, eventos) {
  const [l, v] = p.local && p.visita ? [p.local, p.visita] : equipos(p.partido);
  let mejor = null;
  for (const ev of eventos) {
    const cs = ev.competitions?.[0]?.competitors ?? [];
    const casa = cs.find((c) => c.homeAway === "home");
    const fuera = cs.find((c) => c.homeAway === "away");
    if (!casa || !fuera) continue;
    const nombres = (c) => [c.team.displayName, c.team.shortDisplayName, c.team.location, c.team.name].filter(Boolean);
    const sig = (c, s) => s && c.team.abbreviation?.toUpperCase() === s.toUpperCase() ? 2 : 0;
    const derecho = parecido(l, nombres(casa)) + parecido(v, nombres(fuera)) + sig(casa, p.siglas?.local) + sig(fuera, p.siglas?.visita);
    const reves = parecido(l, nombres(fuera)) + parecido(v, nombres(casa)) + sig(fuera, p.siglas?.local) + sig(casa, p.siglas?.visita);
    const puntos = Math.max(derecho, reves);
    const cerca = Math.abs(Date.parse(ev.date) - inicioMs(p)) <= 3 * 36e5;
    if (cerca && puntos >= 2 && (!mejor || puntos > mejor.puntos)) {
      mejor = derecho >= reves ? { ev, puntos, local: casa, visita: fuera } : { ev, puntos, local: fuera, visita: casa };
    }
  }
  if (!mejor) return null;
  const t = mejor.ev.status.type;
  const fase = t.state === "post" || t.completed ? "final" : t.state === "in" ? "jugando" : "antes";
  const normales = p.deporte === "futbol" ? 2 : p.deporte === "hockey" ? 3 : 4;
  const periodos = (c) => (c.linescores ?? []).map((x) => Number(x.value ?? 0) || 0);
  const pl = periodos(mejor.local);
  const pv = periodos(mejor.visita);
  const suma = (xs) => xs.slice(0, normales).reduce((a, b) => a + b, 0);
  return {
    fase,
    marcador: { local: Number(mejor.local.score ?? 0) || 0, visita: Number(mejor.visita.score ?? 0) || 0 },
    reloj: relojEnEspanol(t.shortDetail ?? "", fase, p.deporte === "hockey"),
    id: mejor.ev.id,
    idLocal: mejor.local.team.id,
    ...pl.length >= normales && pv.length >= normales ? { reglamentario: { local: suma(pl), visita: suma(pv) } } : {},
    prorroga: Math.max(pl.length, pv.length) > normales || /OT|SO|AET|Pen|ET/i.test(t.shortDetail ?? ""),
    suspendido: /POSTPONED|SUSPENDED|CANCELED|CANCELLED|ABANDONED|FORFEIT|DELAYED/i.test(t.name ?? "") || /Postponed|Suspended|Canceled|Abandoned/i.test(t.shortDetail ?? "")
  };
}
function relojEnEspanol(t, fase, hockey) {
  const s = t.trim();
  if (fase === "final") return /OT|SO|AET|Pen/i.test(s) ? hockey ? "Final (con pr\xF3rroga)" : "Final (pr\xF3rroga)" : "Final";
  if (fase === "antes") return "Por empezar";
  const fin = /^end of (?:the )?(\d)(?:st|nd|rd|th)/i.exec(s);
  if (fin && !hockey) return fin[1] === "2" ? "Descanso" : `Fin del ${fin[1]}.\xBA cuarto`;
  if (/^HT$|half ?time|intermission|^end of/i.test(s)) return "Descanso";
  const periodo = /^(\d)(?:st|nd|rd|th)\s+(\d{1,2}:\d{2})$/i.exec(s);
  if (periodo) return `${periodo[1]}.\xBA periodo ${periodo[2]}`;
  const cuarto = /^(\d{1,2}:\d{2}|\d{1,2}(?:\.\d)?) - (\d)(?:st|nd|rd|th)$/i.exec(s);
  if (cuarto) return `${cuarto[2]}.\xBA ${hockey ? "periodo" : "cuarto"} ${cuarto[1]}`;
  const prorroga = /^(?:(\d{1,2}:\d{2}|\d{1,2}(?:\.\d)?) - )?\d?OT\s*(\d{1,2}:\d{2})?$/i.exec(s);
  if (prorroga) return `Pr\xF3rroga ${prorroga[1] ?? prorroga[2] ?? ""}`.trim();
  if (/^SO$/i.test(s)) return "Penales";
  return s;
}
function comoVa(p, m, fase) {
  if (fase === "antes") return null;
  const suya = lineaDeEquipo(p);
  if (suya) {
    const lleva = m[suya.equipo];
    if (suya.lado === "menos") {
      if (lleva > suya.linea) return { texto: "Ya pas\xF3 la l\xEDnea \u2717", bien: false };
      return { texto: fase === "final" ? "Se cumpli\xF3 \u2713" : `${suya.nombre} lleva ${lleva} \xB7 por ahora va bien`, bien: true };
    }
    const meta = Math.floor(suya.linea) + 1;
    if (lleva >= meta) return { texto: "Ya se cumple \u2713", bien: true, barra: 1 };
    return { texto: fase === "final" ? "No lleg\xF3 \u2717" : `${suya.nombre} lleva ${lleva} de ${meta} ${suya.unidad}`, bien: false, barra: lleva / meta };
  }
  const regla = reglaDe(p);
  if (!regla) return null;
  const total = m.local + m.visita;
  const unidad = enPuntos(p) ? "puntos" : "goles";
  if (regla.tipo === "total_goles" && typeof regla.linea === "number") {
    if (regla.lado === "menos") {
      if (total > regla.linea) return { texto: "Ya pas\xF3 la l\xEDnea \u2717", bien: false };
      return { texto: fase === "final" ? "Se cumpli\xF3 \u2713" : "Por ahora va bien", bien: true };
    }
    const meta = Math.floor(regla.linea) + 1;
    if (total >= meta) return { texto: "Ya se cumple \u2713", bien: true, barra: 1 };
    const faltan = meta - total;
    return { texto: fase === "final" ? "No lleg\xF3 \u2717" : `Falta${faltan === 1 ? "" : "n"} ${faltan} ${faltan === 1 ? unidad === "goles" ? "gol" : "punto" : unidad}`, bien: false, barra: total / meta };
  }
  if (regla.tipo === "ganador" && (regla.equipo === "local" || regla.equipo === "visita")) {
    const nuestro = regla.equipo === "local" ? m.local : m.visita;
    const otro = regla.equipo === "local" ? m.visita : m.local;
    if (fase === "final") return nuestro > otro ? { texto: "Gan\xF3 \u2713", bien: true } : { texto: "No gan\xF3 \u2717", bien: false };
    if (nuestro > otro) return { texto: "Por ahora va ganando", bien: true };
    return { texto: nuestro === otro ? "Por ahora empatan" : "Por ahora va perdiendo", bien: false };
  }
  return null;
}
var urlEvento = (ruta, id) => `https://site.api.espn.com/apis/site/v2/sports/${ruta}/scoreboard/${id}`;
var fechaEspn = (p) => p.inicio.slice(0, 10).replace(/-/g, "");

// ../app/src/logica/nube.ts
function limpio2(p) {
  const o = {};
  for (const [k, v] of Object.entries(p)) if (v !== void 0 && k !== "ocultoEnHistorial") o[k] = v;
  if (p.combinada) o.probabilidad = null;
  return o;
}
function conMarca(p, m, cuando) {
  const o = { ...p, estado: m.estado, marcadoEn: cuando };
  if (typeof m.conteo === "number") o.conteo = m.conteo;
  else if (m.estado !== p.estado) delete o.conteo;
  if (m.estado === "pendiente") {
    delete o.resultado;
    delete o.marcador;
  } else if (m.marcador) {
    o.marcador = m.marcador;
    o.resultado = textoDelMarcador(p.pick, m.marcador);
  }
  return limpio2(o);
}
function marcar(dia, id, m, cuando = Date.now()) {
  const enGratis = dia.gratis.some((p) => p.id === id);
  const enPremium = dia.premium.some((p) => p.id === id);
  if (!enGratis && !enPremium) throw new Error(`No encontr\xE9 el pick ${id}.`);
  const gratis = dia.gratis.map((p) => p.id === id ? conMarca(p, m, cuando) : p);
  const premium = dia.premium.map((p) => p.id === id ? conMarca(p, m, cuando) : p);
  let resultados = dia.resultados.filter((p) => p.id !== id);
  if (enPremium && m.estado !== "pendiente") resultados = [...resultados, premium.find((p) => p.id === id)];
  return { gratis, resultados, premium };
}
function marcarSeleccion(dia, id, k, m, cuando = Date.now()) {
  const p = [...dia.gratis, ...dia.premium].find((x) => x.id === id);
  const antes = p?.combinada?.selecciones;
  if (!p || !antes?.[k]) throw new Error(`No encontr\xE9 el pick ${k + 1} de ${id}.`);
  const { marcador, conteo, ...resto } = antes[k];
  const nueva = { ...resto, estado: m.estado, ...m.marcador && m.estado !== "pendiente" ? { marcador: m.marcador } : {}, ...typeof m.conteo === "number" ? { conteo: m.conteo } : {} };
  const selecciones = antes.map((s, i) => i === k ? nueva : s);
  const aMano = p.estado !== estadoDeCombinada(antes);
  const con = (x) => x.id === id ? { ...x, combinada: { ...p.combinada, selecciones }, ...aMano ? {} : { resultado: resultadoDeCombinada(selecciones) } } : x;
  const d = { gratis: dia.gratis.map(con), resultados: dia.resultados.map(con), premium: dia.premium.map(con) };
  return marcar(d, id, { estado: aMano ? p.estado : estadoDeCombinada(selecciones) }, cuando);
}
export {
  comoVa,
  decidir,
  enPuntos,
  equipos,
  fechaEspn,
  inicioMs,
  leerEvento,
  marcar,
  marcarSeleccion,
  pickDeSeleccion,
  rutaEspn,
  urlEvento
};
