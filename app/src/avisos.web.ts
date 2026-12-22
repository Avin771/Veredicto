// Web: por ahora no hay avisos (notificaciones).
export const avisosDisponibles = false;
export interface TiposAvisos { picks: boolean; inicio: boolean; gol: boolean; resultado: boolean }
export const TODOS: TiposAvisos = { picks: true, inicio: true, gol: true, resultado: true };
export interface Preferencias { activo: boolean; tipos: TiposAvisos }
export async function hayPermiso() { return false; }
export async function pedirPermiso() { return false; }
export async function leerPreferencias(_c: string): Promise<Preferencias> { return { activo: false, tipos: { ...TODOS } }; }
export async function guardarPreferencias(_c: string, _p: Preferencias) {}
export async function renovar(_c: string) {}
export async function anotarPickExtra(_d: string) {}
export async function olvidarTelefono() {}
