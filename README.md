<h1 align="center">🎮 PokeCircuit</h1>

<p align="center">
  Tu centro de operaciones para el competitivo de Pokémon.
</p>

<p align="center">
  <a href="https://pokecircuit.com/" target="_blank">
    🌐 Visitar PokeCircuit
  </a>
</p>

<p align="center">
  Crea equipos, genera teamsheets profesionales, registra tus torneos y analiza tu rendimiento para mejorar constantemente en el metajuego.
</p>

<hr>

<h2>Configuración del backend</h2>

<h3>Inicio de sesión con Google</h3>

<p>Configura <code>GOOGLE_CLIENT_ID</code> y <code>GOOGLE_CLIENT_SECRET</code> solo en el backend. En Google Cloud registra como URI de redirección la misma URL configurada en <code>GOOGLE_CALLBACK_URL</code>:</p>

<ul>
  <li>Local: <code>PORT=4000</code>, <code>GOOGLE_CALLBACK_URL=http://localhost:4000/api/auth/google/callback</code> y <code>FRONTEND_URL=http://localhost:3000</code>.</li>
  <li>Producción: <code>NODE_ENV=production</code>, <code>GOOGLE_CALLBACK_URL=https://backupteamsapis.ue.r.appspot.com/api/auth/google/callback</code> y <code>FRONTEND_URL=https://pokecircuit.com</code>.</li>
</ul>

<p>Inicia con una navegación a <code>GET /api/auth/google</code>. El backend redirige a la ruta <code>/auth/callback</code> del frontend, agregando <code>?error=google_auth_failed</code> si el flujo falla. Consulta <code>GET /api/auth/me</code> y cierra la sesión con <code>POST /api/auth/logout</code>, ambos con <code>credentials: 'include'</code>. Logout elimina la cookie del navegador; no revoca JWT emitidos previamente. No cambian los requisitos de API key de las rutas existentes.</p>

<p>En producción el frontend y la API están en sitios distintos y la cookie usa <code>SameSite=None; Secure</code>. Si el navegador bloquea cookies de terceros, la consulta de sesión desde el frontend puede devolver 401 aun tras un callback exitoso.</p>

<p>Instala las dependencias con <code>npm ci</code>, configura las variables de entorno y ejecuta <code>npm run start:dev</code>. La API usa el prefijo <code>/api</code> y escucha en <code>PORT</code> (por defecto, 3000).</p>

<ul>
  <li><code>DB_HOST</code>, <code>DB_PORT</code>, <code>DB_USERNAME</code>, <code>DB_PASSWORD</code> y <code>DB_NAME</code>: conexión PostgreSQL existente. La sincronización automática del esquema está desactivada.</li>
  <li><code>API_KEY</code>: clave compartida enviada en el encabezado <code>x-api-key</code> a las rutas protegidas por el guard global.</li>
  <li><code>EMAIL_USER</code>, <code>EMAIL_PASS</code> y <code>FRONTEND_URL</code>: configuración necesaria para el envío de correos y enlaces de la aplicación.</li>
  <li><code>LOG_ACTIVE</code>: controla el logger propio; es opcional.</li>
</ul>

<p>Los archivos HTML de clasificaciones, rondas y resultados admiten hasta 1 MiB. Ejecuta <code>npm test -- --runInBand</code> para las pruebas unitarias y <code>npm run test:e2e -- --runInBand</code> para las pruebas HTTP con servicios simulados.</p>

<p>Configura <code>JWT_SECRET</code> en el entorno con un secreto largo y aleatorio. La aplicación requiere esta variable para iniciar. Los tokens de sesión y verificación caducan a las 24 horas; los de recuperación de contraseña, a la hora.</p>

<p>Las descargas de equipos aceptan únicamente enlaces HTTPS de <code>pokepast.es</code>. La sincronización de hojas admite <code>docs.google.com</code>, <code>drive.google.com</code> y destinos de descarga de Google autorizados. Cada redirección se valida y se rechazan las direcciones locales o privadas. Las descargas tienen un límite de 10 segundos por solicitud y un tamaño máximo de 1 MiB para Poképaste y 5 MiB para hojas.</p>

<p>Para las operaciones administrativas de carga masiva, configura <code>BULK_OPERATION_TOKEN</code> con un secreto largo, aleatorio y diferente de <code>JWT_SECRET</code> y <code>API_KEY</code>. Las solicitudes a <code>POST /api/sheet/sync-sheet</code>, <code>POST /api/paste-pokes/import</code> y <code>GET /api/teams/teams/actualizarPokes</code> deben enviarlo en el encabezado <code>x-bulk-operation-token</code>, además de la API key habitual. Si no se configura, estas operaciones quedan deshabilitadas. Mantén el token en un entorno privado y no lo incluyas en código de frontend público.</p>

<p>Al cambiar el secreto JWT se invalidan los tokens y enlaces anteriores: los usuarios deberán volver a iniciar sesión o solicitar un nuevo enlace.</p>

<h2>📋 Descripción</h2>

<p>
  <strong>PokeCircuit</strong> es una plataforma creada para jugadores competitivos de Pokémon que desean organizar sus equipos, registrar resultados de torneos y obtener estadísticas detalladas de su desempeño.
</p>

<p>
  La aplicación reúne en un solo lugar herramientas para la gestión de equipos, generación de teamsheets, seguimiento de torneos y análisis de rendimiento, ayudando a jugadores de todos los niveles a prepararse para la competición.
</p>

<h2>🚀 Acceso a la plataforma</h2>

<p>
  Puedes utilizar la plataforma directamente desde:
</p>

<p>
  <a href="https://pokecircuit.com/" target="_blank">
    https://pokecircuit.com/
  </a>
</p>

<h2>✨ Características</h2>

<ul>
  <li>🎯 Creación y administración de equipos competitivos.</li>
  <li>📄 Generación automática de Teamsheets listas para torneos.</li>
  <li>🏆 Registro de participaciones en torneos mediante RUN de jugador.</li>
  <li>📊 Estadísticas personales y análisis de Win Rate.</li>
  <li>📈 Seguimiento histórico de resultados y rendimiento.</li>
  <li>🔍 Exploración de equipos utilizados por la comunidad.</li>
  <li>🌎 Soporte para múltiples idiomas.</li>
  <li>⚡ Actualizaciones constantes según las regulaciones y cambios del metajuego.</li>
</ul>

<h2>🎯 Objetivo</h2>

<p>
  PokeCircuit busca convertirse en la plataforma de referencia para la comunidad competitiva de Pokémon, proporcionando herramientas que faciliten la preparación para torneos, el análisis de estrategias y el seguimiento del progreso de cada entrenador.
</p>

<hr>

<p align="center">
  <strong>Train. Analyze. Compete. Improve.</strong><br>
  🏆 Bienvenido a PokeCircuit.
</p>

## Contrato HTTP v1

Solicita `Accept: application/vnd.pokecircuit.v1+json, application/json` para obtener el contrato uniforme. Sin esa opci?n conservamos los formatos anteriores. Las respuestas var?an por `Accept`. Pueden desplegarse primero el backend y despu?s Vue; no se requiere una migraci?n de datos.

- ?xito: `{ status: "success", code, message, data }`. El c?digo coincide con HTTP. Las listas paginadas incluyen `pagination`; las fichas mantienen `teamJson` y `dataUser` cuando correspondan.
- Error: `{ status: "error", code, message, errorCode, data: null }`. Usa `errorCode` para tomar decisiones; `errors` puede contener detalles de validaci?n. No interpretar un 401 de credenciales o clave API como sesi?n vencida.
- Los controladores nuevos deben devolver datos directamente y lanzar excepciones de Nest. El interceptor envuelve los datos; no devolver un segundo envoltorio. El adaptador de resolvers conserva los formatos previos de usuarios, equipos, Pok?mon y torneos. Las redirecciones, descargas y respuestas 204 no llevan envoltorio.
