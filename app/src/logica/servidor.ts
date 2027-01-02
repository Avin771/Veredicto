// Lo que usa el servidor (functions/) de la lógica de la app: así deciden y marcan igual.
// Se empaqueta en functions/app-logica.js con "npm run preparar" (en functions/).
export { decidir, type Decision, type Partido } from './automatico.ts';
export { comoVa, fechaEspn, inicioMs, leerEvento, rutaEspn, urlEvento, type EnVivo, type Evento } from './envivo.ts';
export { enPuntos } from './decision.ts';
export { pickDeSeleccion } from './combinada.ts';
export { marcar, marcarSeleccion } from './nube.ts';
export { equipos } from './picks.ts';
