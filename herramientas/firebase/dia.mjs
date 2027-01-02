// Funciones para cargar un día y marcar resultados en datos/picks.json.
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { RAIZ } from './comun.mjs';
import { sinCasas } from '../casas.mjs';

const RUTA = new URL('datos/picks.json', RAIZ);
export const leerPicks = () => JSON.parse(readFileSync(RUTA, 'utf8'));
export function guardarPicks(d) {
  d.actualizado = new Date(Date.now() - 5 * 3600e3).toISOString().slice(0, 19) + '-05:00';
  writeFileSync(RUTA, JSON.stringify(d, null, 2) + '\n');
}

/** Corre el revisor de siempre. Si encuentra un problema, se detiene todo. */
export function revisar() {
  try {
    process.stdout.write(execFileSync(process.execPath, ['herramientas/revisar.mjs'], { cwd: RAIZ, encoding: 'utf8' }));
  } catch (e) {
    process.stdout.write(e.stdout ?? '');
    throw new Error('El revisor encontró problemas: no se subió nada a Firebase.');
  }
}

const sinAcentos = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const palabra = (equipo) => sinAcentos(equipo).toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(' ').filter((w) => w.length > 2 && !['new', 'york', 'real', 'club'].includes(w))[0] ?? 'equipo';
function tipoDePick(pick) {
  const t = sinAcentos(pick).toLowerCase();
  if (t.includes('ambos')) return 'ambos-marcan';
  if (t.includes('gol')) return 'goles';
  if (t.includes('gana')) return 'ganador';
  if (t.includes('empate')) return 'empate';
  return 'pick';
}

// Ligas que ESPN tiene y la app no conoce por su nombre: se manda el código con el pick (sin actualizar la app).
const LIGA_ESPN = { 'Premiership de Escocia': 'sco.1', 'Liga de Escocia': 'sco.1', 'National League': 'eng.5', 'Liga saudí': 'ksa.1', 'Liga de Australia': 'aus.1' };
const EXTRAS = { local: 'local', visita: 'visita', siglas: 'siglas', liga_espn: 'ligaEspn', regla: 'regla', por_que_visual: 'porQueVisual', ultimos: 'ultimos', forma: 'forma' };
function extras(p) {
  const o = {};
  for (const [desde, hacia] of Object.entries(EXTRAS)) if (p[desde] !== undefined && p[desde] !== null) o[hacia] = p[desde];
  if (o.porQueVisual) o.porQueVisual = o.porQueVisual.map((b) => ({ ...b, texto: sinCasas(String(b.texto ?? '')) }));
  return o;
}

const deporteDe = (liga) => (/^NHL\b/.test(liga) ? 'hockey' : /^NBA\b/.test(liga) ? 'basquet' : /^NFL\b/.test(liga) ? 'americano' : 'futbol');

/** "Premier League · 9:00" → liga, hora y deporte. */
function ligaYHora(texto) {
  const [liga, horaVista] = texto.split(' · ');
  const hora = horaVista?.trim().padStart(5, '0'); // "9:00" → "09:00"
  if (!/^\d{2}:\d{2}$/.test(hora ?? '')) throw new Error(`Hora no válida en "${texto}"`);
  return { liga, hora, deporte: deporteDe(liga), espn: LIGA_ESPN[liga] ? { ligaEspn: LIGA_ESPN[liga] } : {} };
}

/** Una combinada del JSON: cada selección con su liga, hora y partido. */
function combinadaDelJson(p, fecha) {
  const selecciones = p.selecciones.map((s) => {
    const { liga, hora, deporte, espn } = ligaYHora(s.liga);
    return { inicio: `${fecha}T${hora}`, deporte, competicion: liga, partido: s.partido, pick: s.pick, cuota: s.cuota, ...espn, ...extras(s) };
  });
  return { titulo: p.titulo ?? 'Combinada', nota: p.nota ?? `Tienen que cumplirse los ${selecciones.length} picks`, selecciones };
}

/** Convierte el JSON diario (formato de Claude) en picks del archivo. */
export function picksDelJson(dia, existentes) {
  const usados = new Set(existentes.map((p) => p.id));
  return [...dia.gratis, ...dia.premium].map((p) => {
    const combinada = p.tipo === 'combinada' ? combinadaDelJson(p, dia.fecha) : null;
    const ss = combinada?.selecciones;
    const { liga, hora, deporte, espn } = ss
      ? { liga: [...new Set(ss.map((s) => s.competicion))].join(' + '), hora: ss.map((s) => s.inicio.slice(11)).sort()[0], deporte: ss[0].deporte, espn: {} }
      : ligaYHora(p.liga);
    const [local, visita = ''] = p.partido.split(' vs ');
    let id = ss ? `${dia.fecha}-combinada-${ss.map((s) => palabra(s.partido.split(' vs ')[0])).join('-')}` : `${dia.fecha}-${palabra(local)}-${palabra(visita)}-${tipoDePick(p.pick)}`;
    for (let i = 2; usados.has(id); i++) id = id.replace(/(-\d+)?$/, `-${i}`);
    usados.add(id);
    return {
      id, inicio: `${dia.fecha}T${hora}`, deporte, competicion: liga, partido: p.partido, pick: p.pick, tipo: p.nivel,
      probabilidad: p.probabilidad, cuotaVista: p.cuota, porQue: p.por_que.map(sinCasas), aTenerEnCuenta: p.a_tener_en_cuenta.map(sinCasas),
      cuotaMinima: p.cuota_minima ?? 1.5, estado: 'pendiente',
      // Campos nuevos del JSON diario (desde el 21/12): se guardan tal como vienen; si falta alguno, no pasa nada.
      ...espn,
      // En una combinada, los equipos y siglas van en cada selección.
      ...extras(ss ? { ...p, local: null, visita: null, siglas: null } : p),
      ...(combinada ? { combinada } : {}),
    };
  });
}
