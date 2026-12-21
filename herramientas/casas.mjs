// Los textos no nombran casas de apuestas: cada persona apuesta donde quiere.
export const CASAS = ['Ecuabet', 'Listobet', '1xBet', 'xBet', 'Bet365', 'Betano', 'Betway', 'Bwin', 'Codere', 'Betfair', 'Pinnacle', 'William Hill', 'Stake', 'Betsson', 'Doradobet'];
const nombre = `(?:${CASAS.map((c) => c.replace(/ /g, '\\s')).join('|')})`;
const lista = new RegExp(`\\ben\\s${nombre}(?:(?:,\\s|\\sy\\s)${nombre})*`, 'gi');
const suelta = new RegExp(`\\b${nombre}\\b`, 'i');

/** "leí en Ecuabet y 1xBet" → "leí en las casas de apuestas". */
export const sinCasas = (texto) => texto.replace(lista, 'en las casas de apuestas');
/** ¿El texto todavía nombra alguna casa? */
export const nombraCasa = (texto) => suelta.test(texto);
