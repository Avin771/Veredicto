# Veredicto

App Android de pronósticos deportivos. *Cada pick, un juicio.*

## Qué hay en esta carpeta

| Carpeta | Qué es |
| --- | --- |
| `app/` | La app (Expo / React Native). Se instala una sola vez. |
| `datos/picks.json` | **El archivo de picks.** La app lo lee de internet cada vez que se abre. |
| `datos/ejemplo-picks.json` | Picks de ejemplo del boceto, solo para probar. La app nunca los muestra. |
| `herramientas/revisar.mjs` | El revisor: comprueba el archivo antes de publicarlo. |
| `herramientas/servidor-pruebas.mjs` | Sirve los ejemplos para probar la app en la computadora. |

## Rutina de cada noche

1. Iván le pide a Claude el análisis de la noche.
2. Claude propone los picks de mañana, con su porqué: hasta **1 gratis por deporte y 4 Premium en total**, con cualquier mezcla de fútbol, NBA y NHL.
3. Iván aprueba o pide cambios.
4. Claude agrega los picks aprobados a `datos/picks.json` y marca los de hoy como `acertado`, `fallado` o `anulado`.
5. Claude ejecuta el revisor:
   ```
   node herramientas/revisar.mjs
   ```
   Si dice **✗**, no se publica hasta corregirlo.
6. Claude sube el archivo a GitHub. En unos minutos la app lo tiene, y los picks se ven **desde las 00:00 hora de Ecuador**.

### Reglas que el revisor hace cumplir

- Ningún pick publicado se puede borrar.
- Un resultado cerrado (acertado, fallado o anulado) no se cambia.
- Cuando el partido ya empezó, no se tocan el pick, las cuotas ni la probabilidad.
- No se puede poner resultado a un partido que todavía no empieza.
- Ningún texto puede decir "seguro", "fijo", "garantizado", "100%" y parecidos.

### Campos de cada pick

```json
{
  "id": "2026-12-09-southampton-burnley",
  "inicio": "2026-12-09T15:00",
  "deporte": "futbol",
  "competicion": "Championship",
  "partido": "Southampton vs Burnley",
  "lugar": "St. Mary's",
  "pick": "Gana Southampton",
  "tipo": "gratis",
  "probabilidad": 70,
  "probabilidadMercado": 57,
  "cuotaVista": 1.66,
  "cuotaMinima": 1.57,
  "porQue": ["En casa: 8 ganados, 1 empate, 0 derrotas."],
  "aTenerEnCuenta": ["Perdió su último partido."],
  "estado": "pendiente",
  "resultado": "2-1"
}
```

- `inicio`: fecha y hora **de Ecuador**.
- `deporte`: `futbol`, `basquet` o `hockey`.
- `tipo`: `gratis` o `premium`. Premium puede ser de cualquier deporte, hasta 4 por día.
- `estado`: `pendiente`, `acertado`, `fallado` o `anulado`.
- `lugar` y `resultado` son opcionales.
- `ocultoEnHistorial` (opcional): `true` para que un pick siga guardado en el archivo pero la app no lo muestre ni lo cuente en el Historial. Solo para la etapa de prueba: en una versión pública hay que quitarlo de todos los picks.
- `premiumDesbloqueado` (arriba del archivo): `true` durante la prueba.
- `historialDesde` (opcional, arriba del archivo): primer día que muestra el Historial, por ejemplo `"2026-12-10"`. Los días anteriores siguen guardados en el archivo, solo no se ven.
- `basquetEnLaManana` (opcional, arriba del archivo): lista de días cuyos picks de básquet se publican en la mañana, por ejemplo `["2026-12-13"]`. Mientras falten, la app avisa que se publican más tarde en la mañana. Por la mañana se agregan los picks de básquet al archivo, antes de que empiecen sus partidos.

## Probar la app en la computadora

```
node herramientas/servidor-pruebas.mjs
cd app
set EXPO_PUBLIC_PICKS_URL=http://localhost:8787/picks.json
npx expo start --web
```

Para ver los casos especiales, abre `http://localhost:8787/modo/sin-basquet`, `/modo/vacio`, `/modo/caido` (simula que no hay internet) o `/modo/normal`.

Pruebas automáticas: `node --test herramientas/` y `cd app && npm test`.

## Firebase (web y, más adelante, Android)

Los picks se reparten en Firebase (proyecto `veredicto-ac70c`):
- `picks_publicos/{día}`: los gratis y los Premium ya terminados. Cualquiera los ve desde las 00:00 de ese día.
- `picks_premium/{día}`: los Premium del día. Solo los ve un correo verificado con Premium vigente.
- `premium/{correo}`: hasta cuándo tiene Premium cada correo. Cada persona ve solo el suyo.

Las reglas están en `firestore.rules`. Desde la web solo escribe un administrador, y solo para marcar resultados (Cuenta › Opciones de desarrollador: Resultados y Premium). Todo lo demás lo hacen estos scripts, con la llave de administración guardada **fuera** del proyecto en `C:\Users\Admin\Veredicto-secretos\cuenta-servicio.json` (nunca va a GitHub).

```
node herramientas/firebase/publicar.mjs "Veredicto picks 2026-12-21.json"   # carga el día y lo sube
node herramientas/firebase/resultados.mjs 2026-12-21 ganado,perdido,...      # marca resultados y los sube
node herramientas/firebase/subir.mjs                                         # trae las marcas de la web y deja Firebase igual a datos/picks.json
node herramientas/firebase/traer.mjs                                         # solo trae a datos/picks.json lo marcado en la web
node herramientas/firebase/admins.mjs agregar correo | quitar | listar      # quién puede marcar resultados en la web
node herramientas/firebase/premium.mjs agregar correo 30 | renovar | quitar | listar | fundadores archivo.txt
node herramientas/firebase/probar-reglas.mjs                                 # prueba las reglas contra Firebase
```

La web sale del mismo código de la app (`cd app && npx expo export --platform web`) y se publica en Firebase Hosting (`veredicto.web.app`). Los picks ocultos y los días antes del 10/12 no se suben.
