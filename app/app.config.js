// Completa app.json según la versión que se arma con EAS.
// - Producción (perfil "produccion"): IDs reales de AdMob de anuncios.json. Si faltan, no se arma.
// - Todas las demás (APK de prueba, prueba interna y cerrada): el ID de app de prueba de Google.
const anuncios = require('./anuncios.json');

const APP_DE_PRUEBA = 'ca-app-pub-3940256099942544~3347511713'; // ID de app de prueba de Google (Android)

module.exports = ({ config }) => {
  const produccion = process.env.EAS_BUILD_PROFILE === 'produccion';
  if (produccion && !anuncios.appAndroid) {
    throw new Error('Falta el ID real de la app de AdMob en app/anuncios.json (appAndroid).');
  }
  config.plugins = [
    ...config.plugins.filter((p) => p !== 'react-native-google-mobile-ads' && p !== '@react-native-google-signin/google-signin'),
    ['react-native-google-mobile-ads', { androidAppId: produccion ? anuncios.appAndroid : APP_DE_PRUEBA, delayAppMeasurementInit: true }],
  ];
  // Permisos que Expo agrega solo y la app no usa: así Play Console no pregunta por ellos.
  config.android.blockedPermissions = [
    'android.permission.SYSTEM_ALERT_WINDOW',
    'android.permission.READ_EXTERNAL_STORAGE',
    'android.permission.WRITE_EXTERNAL_STORAGE',
  ];
  return config;
};
