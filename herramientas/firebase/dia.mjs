// Funciones para cargar un día y marcar resultados en datos/picks.json.
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { RAIZ } from './comun.mjs';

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

/** Convierte el JSON diario (formato de Claude) en picks del archivo. */
export function picksDelJson(dia, existentes) {
  const usados = new Set(existentes.map((p) => p.id));
  return [...dia.gratis, ...dia.premium].map((p) => {
    const [liga, hora] = p.liga.split(' · ');
    if (!/^\d{2}:\d{2}$/.test(hora ?? '')) throw new Error(`Hora no válida en "${p.liga}"`);
    const [local, visita = ''] = p.partido.split(' vs ');
    let id = `${dia.fecha}-${palabra(local)}-${palabra(visita)}-${tipoDePick(p.pick)}`;
    for (let i = 2; usados.has(id); i++) id = id.replace(/(-\d+)?$/, `-${i}`);
    usados.add(id);
    const deporte = /^NHL\b/.test(liga) ? 'hockey' : /^NBA\b/.test(liga) ? 'basquet' : 'futbol';
    return {
      id, inicio: `${dia.fecha}T${hora}`, deporte, competicion: liga, partido: p.partido, pick: p.pick, tipo: p.nivel,
      probabilidad: p.probabilidad, cuotaVista: p.cuota, porQue: p.por_que, aTenerEnCuenta: p.a_tener_en_cuenta,
      cuotaMinima: p.cuota_minima ?? 1.5, estado: 'pendiente',
    };
  });
}
