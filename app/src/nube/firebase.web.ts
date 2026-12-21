// Firebase en la web: la sesión queda guardada en el navegador.
// La configuración de Firebase es pública por diseño: lo que protege los Premium son las reglas.
import { getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import { browserLocalPersistence, browserPopupRedirectResolver, initializeAuth, type Auth } from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';

// El inicio de sesión usa el mismo dominio de la página (así funciona en iPhone), pero solo en los
// dominios que Google ya autorizó. Al autorizar uno nuevo en Google Cloud, se agrega aquí.
const DOMINIOS_AUTORIZADOS = ['veredicto.web.app', 'veredicto-ac70c.web.app', 'veredicto-ac70c.firebaseapp.com'];
const enHosting = typeof location !== 'undefined' && DOMINIOS_AUTORIZADOS.includes(location.hostname);
const configuracion = {
  apiKey: 'AIzaSyBlY6xlWEtVdjT_KBSgZ2yPrRTrKsjHjBs',
  authDomain: enHosting ? location.host : 'veredicto-ac70c.firebaseapp.com',
  projectId: 'veredicto-ac70c',
  storageBucket: 'veredicto-ac70c.firebasestorage.app',
  messagingSenderId: '562300331434',
  appId: '1:562300331434:web:6708f5242c3e189e0337d3',
};


let auth: Auth;
let db: Firestore;
let app: FirebaseApp;
export function iniciar() {
  if (!auth) {
    app = getApps()[0] ?? initializeApp(configuracion);
    auth = initializeAuth(app, { persistence: browserLocalPersistence, popupRedirectResolver: browserPopupRedirectResolver });
    auth.languageCode = 'es';
    db = getFirestore(app);
  }
  return { auth, db, app };
}
