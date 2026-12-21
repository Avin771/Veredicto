// Web: no se vende Premium aquí (Iván lo activa a mano por la lista).
export const comprasDisponibles = false;
export type IdPlan = 'mensual' | 'trimestral' | 'anual';
export interface PlanCompra { id: IdPlan; precio: string; oferta: string }
export type Resultado = { tipo: 'listo' } | { tipo: 'pendiente' } | { tipo: 'cancelado' } | { tipo: 'error'; mensaje: string };
export const ORDEN_PLANES: IdPlan[] = ['mensual', 'trimestral', 'anual'];
export async function leerPlanes(): Promise<PlanCompra[]> { return []; }
export function prepararCompras(_recargar: () => Promise<void>) {}
export async function comprar(_plan: PlanCompra): Promise<Resultado> { return { tipo: 'cancelado' }; }
export async function restaurar(): Promise<boolean> { return false; }
export async function administrar() {}
