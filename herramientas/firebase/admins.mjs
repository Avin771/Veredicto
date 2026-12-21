// Quién puede marcar resultados desde la web.
//   node herramientas/firebase/admins.mjs agregar correo@gmail.com
//   node herramientas/firebase/admins.mjs quitar correo@gmail.com
//   node herramientas/firebase/admins.mjs listar
import { baseDeDatos } from './comun.mjs';

const [accion, correoCrudo] = process.argv.slice(2);
const correo = correoCrudo?.trim().toLowerCase();
const db = baseDeDatos();
if (accion === 'agregar' && correo) {
  await db.doc(`admins/${correo}`).set({ desde: new Date() });
  console.log(`✓ ${correo} ya puede marcar resultados (debe entrar a la web con ese correo).`);
} else if (accion === 'quitar' && correo) {
  await db.doc(`admins/${correo}`).delete();
  console.log(`✓ ${correo} ya no puede marcar resultados.`);
} else if (accion === 'listar') {
  const todos = await db.collection('admins').get();
  console.log(todos.empty ? 'No hay administradores.' : todos.docs.map((d) => `- ${d.id}`).join('\n'));
} else {
  console.log('Uso: admins.mjs agregar|quitar correo  ·  admins.mjs listar');
  process.exit(1);
}
