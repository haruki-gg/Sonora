# Sonora: cómo ponerla en marcha

## 1. Publicar la carpeta
Sube los archivos a un alojamiento con HTTPS (GitHub Pages, Netlify, Cloudflare Pages).
Anota la dirección exacta, por ejemplo https://tusitio.netlify.app/
No funciona abriendo index.html con doble clic.

## 2. YouTube Music (Google)
1. En console.cloud.google.com crea un proyecto.
2. Activa "YouTube Data API v3".
3. Configura la pantalla de consentimiento en modo de prueba y agrega tu correo como usuario de prueba.
4. Crea un "ID de cliente OAuth" de tipo Aplicación web.
5. En "Orígenes de JavaScript autorizados" pon el origen de tu sitio (sin / final).
6. Copia el ID en config.js (googleClientId).

## 3. Spotify
1. En developer.spotify.com/dashboard crea una app con Web API.
2. En "Redirect URIs" pon la dirección exacta de tu página.
3. Copia el Client ID en config.js (spotifyClientId). No uses el Client Secret.
Requiere Spotify Premium en la cuenta dueña de la app, máximo 5 usuarios (agrégalos en el panel),
y solo entrega canciones de playlists propias o colaborativas.

## Notas
- La música suena con el reproductor de YouTube, que debe quedar visible y puede mostrar anuncios.
- Las búsquedas tienen un límite diario de la API de YouTube. Las canciones de Spotify gastan una búsqueda la primera vez.
- Para reproducir canciones importadas de Spotify, conecta también YouTube.
- La biblioteca se guarda en cada navegador.
- Deezer no está incluido.
