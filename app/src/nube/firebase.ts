// Firebase en Android: la sesión queda guardada en el teléfono (AsyncStorage).
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getApps, initializeApp, type FirebaseApp } from 'firebase/app';
// @ts-expect-error: getReactNativePersistence solo existe en la versión de Firebase para React Native.
import { getReactNativePersistence, initializeAuth, type Auth } from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';

const configuracion = {
  apiKey: 'AIzaSyBlY6xlWEtVdjT_KBSgZ2yPrRTrKsjHjBs',
  authDomain: 'veredicto-ac70c.firebaseapp.com',
  projectId: 'veredicto-ac70c',
  storageBucket: 'veredicto-ac70c.firebasestorage.app',
  messagingSenderId: '562300331434',
  appId: '1:562300331434:android:51ebbd69c32365e40337d3',
};

let auth: Auth;
let db: Firestore;
let app: FirebaseApp;
export function iniciar() {
  if (!auth) {
    app = getApps()[0] ?? initializeApp(configuracion);
    auth = initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) });
    auth.languageCode = 'es';
    db = getFirestore(app);
  }
  return { auth, db, app };
}
