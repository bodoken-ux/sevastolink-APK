# SEVASTOLINK -> APK automatica en GitHub

Este proyecto ya esta preparado para que **GitHub compile la APK por ti**
cada vez que subas cambios. No hace falta Android Studio ni compilar nada
en tu ordenador.

---

## Que se ha cambiado del proyecto original

| Archivo | Cambio | Motivo |
|---|---|---|
| `www/index.html` | **Intacto** | Firebase (chat global) funciona con internet. |
| `www/style.css` | **Intacto** | Google Fonts carga con internet. |
| `www/data.js` | **Intacto** | Las 48 imagenes siguen en sus URLs originales. |
| `www/app.js` | Sustituida la llamada a `/.netlify/functions/chat` por la funcion local `apolloLocalReply()` | La funcion de Netlify ya no existia: sin ese cambio, APOLLO respondia siempre "[ERROR] CONEXION PERDIDA". |

Todo lo demas sigue igual que tu version original.

**Sobre la IA de APOLLO:** la funcion de Netlify era la que hablaba con Gemini.
Como ya no existe en tu repo, la he sustituido por respuestas locales del nucleo
(reconoce ESTADO, ALIEN, WEYLAND, DIRECTIVA, RIPLEY, TRIPULACION, AYUDA).
Si algun dia quieres recuperar la IA real, hay que volver a crear
`netlify/functions/chat.js` con tu clave de Gemini.

---

## Antes de subir: mete tus audios

En `www/audio/` tienen que estar estos dos archivos:

- `soundreality-tape-cassette-insert-172758.mp3`
- `cassette-player-button.mp3`

Sin ellos la app arranca igual, pero no suenan el cassette ni el teclado.
**Tienen que estar en GitHub**, si no, no entraran en la APK.

---

## Subirlo a GitHub

1. Crea un repositorio nuevo (puede ser privado).
2. Sube **todo el contenido de esta carpeta**, incluida la carpeta oculta
   `.github` (es la que lleva la compilacion automatica).
   Si usas la web de GitHub, arrastra la carpeta entera. Ojo: al arrastrar,
   comprueba despues que `.github/workflows/build-apk.yml` aparece en el repo.

   Con terminal es mas seguro:

   ```bash
   cd sevastolink-android
   git init
   git add .
   git commit -m "SEVASTOLINK APK"
   git branch -M main
   git remote add origin https://github.com/TU-USUARIO/TU-REPO.git
   git push -u origin main
   ```

---

## Descargar la APK

1. Al subir, GitHub empieza a compilar solo. Ve a la pestana **Actions**
   de tu repositorio y veras el proceso "Compilar APK" en marcha.
2. Tarda unos **5-8 minutos** la primera vez (las siguientes, menos).
3. Cuando acabe, entra en esa ejecucion y baja hasta **Artifacts**.
   Descarga **sevastolink-apk** (viene en un ZIP).
4. Dentro esta `sevastolink.apk`. Pasalo al movil y lo instalas.
   Android te pedira activar **"Instalar apps de fuentes desconocidas"** una vez.

Para volver a compilar a mano sin subir nada: Actions -> Compilar APK ->
boton **Run workflow**.

---

## Notas

- La APK que genera es **debug**: sirve para instalar y usar, pero no esta
  firmada para publicar en Google Play. Para eso haria falta un keystore.
- `android/` no esta en el repo: el workflow lo crea solo en cada compilacion
  (`npx cap add android`). Asi nunca se queda desincronizado con tu web.
- **Horizontal**: fijada en el manifest. Para cambiarla a vertical, hay que
  editar el workflow o el `AndroidManifest.xml` que se genera.
- **Privacidad importante**: las claves de Firebase estan en el `index.html`.
  Si el repositorio es publico, cualquiera puede usarlas. Con el repo privado
  no hay problema. Si lo haces publico, conviene restringir la clave en la
  consola de Firebase por dominio y cambiar las reglas de la base de datos.
- Si el workflow falla en el paso "Compilar la APK", casi siempre es por la
  version de Java o del SDK: sube a `java-version: '21'` en el archivo del
  workflow.
