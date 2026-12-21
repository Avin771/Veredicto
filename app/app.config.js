// Completa app.json según la versión que se arma con EAS.
// - Producción (perfil "produccion"): IDs reales de AdMob de anuncios.json. Si faltan, no se arma.
// - Todas las demás (APK de prueba, prueba interna y cerrada): el ID de app de prueba de Google.
const { withAppBuildGradle } = require('expo/config-plugins');
const anuncios = require('./anuncios.json');

// Play Billing: expo-iap trae una versión; aquí se fija la más reciente (Gradle usa la mayor).
const PLAY_BILLING = '9.2.1';
const conPlayBilling = (config) =>
  withAppBuildGradle(config, (c) => {
    const linea = `    implementation 'com.android.billingclient:billing:${PLAY_BILLING}'`;
    if (!c.modResults.contents.includes('com.android.billingclient:billing:')) {
      c.modResults.contents = c.modResults.contents.replace(/dependencies\s*\{/, (m) => `${m}\n${linea}`);
    }
    return c;
  });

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
  return conPlayBilling(config);
};
