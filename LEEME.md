# Repaso B1 — guía de instalación

App web instalable (PWA). El mismo código funciona en el móvil y en la tablet. Se instala desde Chrome como una app normal, funciona sin conexión y se actualiza sola sin perder el progreso.

## Archivos

| Archivo | Qué es |
|---|---|
| `index.html`, `styles.css`, `app.js` | Pantallas |
| `engine.js` | Reglas: lecciones, rotación 3-2-2, puntuación, Tops, grupo Repaso, logros |
| `vocab.js` | Las 1.075 palabras en 23 grupos (generado desde el CSV) |
| `sync.js`, `config.js` | Sincronización en la nube con la cuenta de Google |
| `sw.js`, `manifest.webmanifest`, iconos | Para instalarla y que funcione sin conexión |

## Paso 1 — Publicarla (GitHub Pages, gratis)

1. Crea una cuenta en github.com y un repositorio nuevo, por ejemplo `repaso-b1` (público).
2. Pulsa **Add file → Upload files** y sube todos los archivos de esta carpeta.
3. Ve a **Settings → Pages**. En "Branch" elige `main` y la carpeta `/ (root)`. Pulsa Save.
4. En un minuto la app estará en `https://TU-USUARIO.github.io/repaso-b1/`.

## Paso 2 — Activar la sincronización móvil ↔ tablet (Firebase, gratis)

1. Entra en console.firebase.google.com con TU cuenta y crea el proyecto `repaso-b1` (Analytics no hace falta).
2. **Authentication → Sign-in method → Google → Habilitar**.
3. **Authentication → Settings → Authorized domains → Add domain** y escribe `TU-USUARIO.github.io`.
4. **Firestore Database → Crear base de datos** (ubicación `europe-west`, modo producción). En la pestaña **Reglas** pega esto y publica:

   ```
   rules_version = '2';
   service cloud.firestore {
     match /databases/{db}/documents {
       match /usuarios/{uid} {
         allow read, write: if request.auth != null && request.auth.uid == uid;
       }
     }
   }
   ```
   Así cada cuenta solo puede leer y escribir su propio progreso.
5. **Configuración del proyecto (rueda dentada) → Tus apps → icono web `</>`**. Registra la app y copia el bloque `firebaseConfig`.
6. Pégalo en `config.js`, en `window.FIREBASE_CONFIG = { ... }`, y vuelve a subir ese archivo a GitHub.

## Paso 3 — Instalarla en la tablet y en el móvil

1. Abre la dirección de la app en **Chrome**.
2. Menú ⋮ → **Instalar aplicación** (o "Añadir a pantalla de inicio").
3. En la app: **Logros → Estadísticas → Entrar con Google**, con la cuenta de la niña. Haz lo mismo en el otro aparato.

> **Family Link:** al entrar con una cuenta supervisada, puede que Google te pida aprobar el acceso desde tu app Family Link. Apruébalo una vez en cada aparato.

## Actualizar la app

- Cambia los archivos que quieras y vuelve a subirlos a GitHub.
- En `sw.js`, sube la versión (`repaso-b1-v1` → `repaso-b1-v2`) para que los aparatos descarguen la versión nueva.
- El progreso no se toca: está en la nube y en el aparato.

## Cambiar el vocabulario

Regenera `vocab.js` desde el CSV con este comando (dentro de la carpeta):

```
python3 -c "import csv,json;r=list(csv.reader(open('vocabulario_euskera_B1.csv',encoding='utf-8')));open('vocab.js','w',encoding='utf-8').write('window.VOCAB='+json.dumps([{'g':x[0],'eu':x[1].strip(),'es':x[2].strip()} for x in r[1:] if x],ensure_ascii=False)+';')"
```

Cada palabra se identifica por su **grupo + palabra en euskera**. Si añades palabras o corriges el castellano, no se pierde nada. Si cambias el nombre de un grupo o la palabra en euskera, esa palabra empieza de cero.

## Copias de seguridad

**Logros → Estadísticas → Exportar copia** descarga un `.json` con todo el progreso. **Importar copia** lo restaura.
