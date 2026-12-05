# Historial de cambios

## 0.17.0 — 2026-12-05

- **Títulos locales inteligentes (`derive_thread_title`):** `memory_db.py` limpia saludos y prefijos conversacionales en español, inglés y portugués de Brasil al asignar el título automático de un hilo nuevo, recorta en límites de palabra hasta `48` caracteres y conserva nombres propios de OSRS sin llamadas al modelo.
- **Modo borrador limpio (`POST /api/conversations/draft`):** iniciar una nueva conversación limpia `active_thread_id` (`null`) y el historial en RAM sin insertar filas vacías en `memories.sqlite3` hasta enviar el primer mensaje.
- **Fijado, renombrado inline, búsqueda y vista previa en SQLite (`memory_db.py` + `web_app.py`):** migración idempotente de la columna `pinned` en `chat_threads`, vista previa `last_message` en una línea (`<= 90` caracteres), orden fijadas primero, búsqueda parametrizada `GET /api/conversations?q=...` (`LIKE ? ESCAPE '\'` sobre títulos y mensajes), `POST /api/conversations/rename` y `POST /api/conversations/pin` con protecciones loopback/Origin/CSRF, bloqueo `409`, validación `400`/`404` y cero llamadas al modelo. Compatible con copias de seguridad `schema_version: 1` (exporta e importa `pinned` opcional).
- **Panel animado de conversaciones (`ConversationPanel.tsx` + `ChatView.tsx` + `AppContext.tsx`):** reemplaza el `<select>` previo por un encabezado `.thread-header` (`#threads-toggle-btn`, renombrado rápido, `#new-chat-btn` en modo borrador) y un panel colapsable animado `.thread-panel` con buscador `#thread-search`, grupos **Fijadas** / **Recientes**, vista previa, conteo de mensajes, marcas relativas, fijado, renombrado inline y confirmación de eliminación en 2 pasos, con CSP estricta (cero `style=` en línea y cero `<img>`) y traducciones en `es`/`en`/`pt-BR`.
- Versión `0.17.0` alineada en `pyproject.toml` y `frontend/package.json`; documentación sincronizada en español, inglés y portugués de Brasil; validación: **142 pruebas Python**, **32 pruebas React (`Vitest`)** y **34 casos DOM**.

## 0.16.0 — 2026-12-05

- **Icono nativo de la aplicación RuneScribe:** emblema original en `ui/runescribe.ico` (4 fotogramas PNG RGBA de 16/32/48/64 px) y `ui/runescribe.svg` (`viewBox="0 0 64 64"`, sin `<script>`), servidos localmente en `GET /favicon.ico` y `GET /icon.svg` (`Cache-Control: public, max-age=86400`), enlazados en `frontend/index.html`, y aplicados a la ventana nativa en Windows mediante `SetCurrentProcessExplicitAppUserModelID('RuneScribe.OSRSCompanion')` y `webview.start(..., icon=...)`.
- **Proxy y caché local de iconos de objetos OSRS:** nuevo módulo `item_icons.py` (`ItemIconCache`, sin credenciales ni `trust_env`, `allow_redirects=False`, validación estricta de enteros `1..99999`, firma PNG `\x89PNG\r\n\x1a\n` y límite de 64 KiB, LRU en RAM de 512 entradas, caché negativa acotada de 300 s y persistencia atómica en `.auth/icon-cache/` hasta 1.000 archivos) expuesto en `GET /api/item-icon/<id>` (`web_app.py`, `200`/`400`/`404`/`403`, `X-Content-Type-Options: nosniff`, `Cache-Control: public, max-age=604800`, CSP intacta con `img-src 'self' data:` y cero llamadas al modelo).
- **Iconos de objetos en la interfaz:** nuevo componente `ItemIcon` (`frontend/src/components/ui/item-icon.tsx`, validación `1..99999`, respaldo ante `onError` y cero `style=` en línea) integrado en Banco e Inventario (`BankDrawer.tsx`), Equipo con respaldo `GameIcon` y Ofertas GE (`GearAndSlayer.tsx`), resultados GE (`DirectOracle.tsx`), Seguimiento GE (`MarketPanel.tsx` usando `item_id` de OSRS sin colisionar con el `id` de fila SQLite en `market.py` y `osrs.ts`) y High Alch (`MarketPanel.tsx`).
- Versión `0.16.0` alineada en `pyproject.toml` (añadiendo `"item_icons"` en `py-modules` y `"*.ico"`, `"*.svg"` en `ui`) y `frontend/package.json`; documentación sincronizada en español, inglés y portugués de Brasil; validación: **137 pruebas Python**, **32 pruebas React (`Vitest`)** y **34 casos DOM**.

## 0.15.1 — 2026-12-04

- Manejo limpio de desconexiones abortadas (`BrokenPipeError`, `ConnectionResetError`, `ConnectionAbortedError` / `WinError 10053`) en `web_app.py` (`Handler.send_body`, `do_GET`, `mutate`) para evitar errores `500` secundarios y trazas en consola cuando el cliente cancela o cierra una petición en curso.
- Corrección de animaciones en Windows WebView2 (`globals.css`): `.collapsible-body[hidden]` mantiene `display: grid !important` para animar la apertura y cierre de `Section` (`forceMount`), las transiciones de *hover* (`240 ms`) usan bordes y brillo dorados suaves, y `@media (prefers-reduced-motion: reduce)` desactiva el desplazamiento posicional (`transform: none`) sin anular las transiciones suaves de color, opacidad, borde y colapsables cuando Windows reporta `SPI_GETCLIENTAREAANIMATION = 0`.
- Versión `0.15.1` alineada en `pyproject.toml` y `frontend/package.json`; validación: **130 pruebas Python**, **30 pruebas React (`Vitest`)** y **34 casos DOM**.

## 0.15.0 — 2026-12-04

- Animaciones suaves de *hover* (`180 ms`) y apertura/cierre de secciones colapsables tanto en `Section` de Radix (`section.tsx` con `forceMount` y `.collapsible-inner` mediante `grid-template-rows`) como en `<details>` nativos (`rs-panel-reveal` y rotación de chevrón en `globals.css`), respetando `prefers-reduced-motion: reduce`.
- Rediseño del menú desplegable (`dropdown-menu.tsx` + `globals.css`): fondo oscuro animado sin borde blanco (`.rs-dropdown-content`), encabezados de sección diferenciados en dorado (`.rs-dropdown-label`), separadores degradados e ítems animados; limpieza de anillos de foco a `:focus-visible` dorado sutil en `button.tsx` y `globals.css` (sin contornos azules al hacer clic).
- Orden exacto **3×8** de la pestaña de habilidades de OSRS en `SkillsGrid.tsx` (normalizando `runecrafting`/`defense`/`hitpoint`) y rediseño de los 23 emblemas de habilidades en `frontend/src/styles/sprites.css`, conservando los 39 sprites SVG `24×24` distintos con `stroke="#090d16"` y cero etiquetas `<img>`.
- Separación de **Árboles frutales** (`Fruit trees` / `Árvores frutíferas` en `frontend/src/lib/i18n.ts`) frente a `Tree patches` regulares y `Otros cultivos` en `RunsTracker.tsx`.
- Regla en `inference.py` (`SYSTEM`) para conservar siempre en inglés original los nombres propios de OSRS (quests, items, NPCs, bosses, skills, spells, prayers, achievement diaries y ubicaciones) incluso al responder en español o portugués, sin alterar el protocolo SIWC.
- Versión `0.15.0` alineada en `pyproject.toml` y `frontend/package.json`; documentación sincronizada en español, inglés y portugués de Brasil; validación: **129 pruebas Python**, **30 pruebas React (`Vitest`)** y **34 casos DOM**.

## 0.14.0 — 2026-12-02

- **Persistencia de preferencias de ventana nativa:** `window_always_on_top` y `window_mode` (`compact`/`wide`) guardados de forma atómica en `.auth/settings.json` (`main.py`, serializado con `_SETTINGS_LOCK`, ignorando valores corruptos), restaurados al abrir `pywebview` en `serve()` y con reversión automática ante `OSError` en `POST /api/window` (manteniéndose disponible durante el chat).
- **Copia de seguridad local JSON (`schema_version: 1`):** `export_backup` e `import_backup` en `memory_db.py`, endpoints `GET /api/backup/export` y `POST /api/backup/import` (hasta 512 KiB con CSRF, bloqueo `409` durante el chat y drenaje acotado de cuerpo en `413` mediante `Handler.discard_request_body` para evitar `RST` en Windows). Importación atómica en `BEGIN IMMEDIATE`, validación estricta, omisión de duplicados y respeto de topes (50 metas / 20 GE), sin exportar credenciales, tokens, ajustes ni rutas. Panel `BackupPanel.tsx` en `es`/`en`/`pt-BR` con validación local de tamaño/JSON, `<details>` nativo (cero `style=`, cero `<img>`) y refresco automático tras importar.
- Versión `0.14.0` alineada en `pyproject.toml` y `frontend/package.json`; documentación sincronizada en español, inglés y portugués de Brasil; validación: **128 pruebas Python**, **28 pruebas React (`Vitest`)** y **34 casos DOM**.

## 0.13.0 — 2026-12-02

- **Seguimiento GE** persistente en SQLite (`ge_watchlist` en `memory_db.py`, índice único insensible a mayúsculas, comprobación de duplicados `BEGIN IMMEDIATE`, límite de 20 objetos y objetivos opcionales `target_buy`/`target_sell`), módulo `market.py` (impuesto GE del 2 % desde 50 GP con tope de 5 M GP, margen neto, beneficio de High Alch, alertas de compra/venta y cero consultas al proveedor con `refresh=0`), endpoints `GET /api/watchlist[?refresh=1]`, `POST /api/watchlist`, `POST`/`DELETE /api/watchlist/delete` (CSRF, `409` durante el chat, `WikiError` → `502`), panel `MarketPanel.tsx` y botón de 1 clic en `DirectOracle.tsx`.
- **Calculadora de High Alch** (`GET /api/alch?q=<item>[&nature=<int>]` en `web_app.py` + `market.py` + `MarketPanel.tsx`) con coste observado de Nature rune o valor manual (`1..10000`), beneficio por lanzamiento, ROI %, beneficio por límite de 4 h y GP/h a 1.200 lanzamientos/h, sin llamadas al modelo.
- **Progreso de sesión en RAM** (`session_tracker.py`, `GET /api/session`, `POST /api/session/reset`, `SessionProgressCard.tsx`): seguimiento thread-safe y sin lecturas de disco de tiempo transcurrido, XP ganada, XP/h, niveles, delta neto de GP (monedas + platinum tokens), Quest Points, deltas por habilidad y bajas de jefes (hasta 12), con reinicio automático al cambiar `state_file` y reinicio manual disponible incluso durante el chat.
- Versión `0.13.0` alineada en `pyproject.toml` (añadiendo `"market"` y `"session_tracker"` a `py-modules`) y `frontend/package.json`; documentación sincronizada en español, inglés y portugués de Brasil; validación: **123 pruebas Python**, **26 pruebas React (`Vitest`)** y **34 casos DOM**.

## 0.12.0 — 2026-11-28

- Planificador de metas local en RAM sin llamadas al modelo: tabla `goals` en `memories.sqlite3` (`memory_db.py`, índices únicos parciales, comprobación de duplicados en transacción `BEGIN IMMEDIATE` y límite de 50 metas) y módulo `goals.py` con 8 metas predefinidas de OSRS, 23 habilidades canónicas con alias, evaluación completa de >40 misiones, diarios y estado no disponible sin lecturas de disco.
- API local de metas (`GET /api/goals`, `POST /api/goals`, `POST`/`DELETE /api/goals/delete` en `web_app.py`, con protecciones loopback/Host/Origin/Sec-Fetch-Site/CSRF, bloqueo `409` durante el chat y validación `400`) y panel `GoalsPlanner.tsx` en `#gear-content` con `<progress>` y `<details>` nativos (cero `style=` en línea y cero `<img>`), traducciones `es`/`en`/`pt-BR` y botón de 1 clic para pedir ruta al chat.
- Code-splitting con Vite 8 Rolldown en `frontend/vite.config.ts` (`react-vendor`, `markdown-vendor`, `ui-vendor`): 5 chunks JS en `frontend/dist/assets/*.js` todos menores de `500 kB` (`0.71 kB`–`213.78 kB`) sin avisos de tamaño de Vite, conservando prerenderizado síncrono, CSP estricta y ausencia de token CSRF en los JS.
- Versión `0.12.0` alineada en `pyproject.toml` (añadiendo `"goals"` en `py-modules`) y `frontend/package.json`; documentación sincronizada en español, inglés y portugués de Brasil; validación: **115 pruebas Python**, **23 pruebas React (`Vitest`)** y **34 casos DOM**.

## 0.11.0 — 2026-11-28

- Selector multi-personaje en caliente: `is_character_snapshot_file` (validación de JSON regular `.json` de hasta 1 MiB, `utf-8-sig`, claves de Character Snapshot y `allow_nan=False`) y `StateMonitor.switch_path` / `restore_unavailable_path` thread-safe con reversión automática y cambio de carpeta vigilada por `watchdog` en `state_monitor.py`.
- Descubrimiento y cambio por API local: `GET /api/state-files` (archivo activo, hasta 10 rutas en `recent_state_files` de `.auth/settings.json` y hasta 20 vecinos `.json` validados, excluyendo archivos de configuración) y `POST /api/state-files/select` (protecciones loopback/Host/Origin/Sec-Fetch-Site/CSRF, bloqueo `409` durante el chat, `400` ante archivos no válidos y reversión con `500` sanitizado si falla la persistencia), más menú de personajes y barra inline `Cambiar archivo JSON…` en `TopAppBar.tsx`.
- Alertas locales opcionales de **Farming & Birdhouses** sin llamadas al modelo: insignia verde de listos, botón `#run-alerts-toggle` persistido en `localStorage` (`runescribe.run_alerts`, desactivado por defecto), aviso sonoro sintetizado mediante Web Audio API (`frontend/src/lib/alerts.ts`, sin assets externos y CSP intacta), banner descartable `.run-alert-banner` deduplicado por archivo y notificación opcional del navegador (`Notification` solo con permiso concedido).
- Traducciones completas en `es`, `en` y `pt-BR` (`frontend/src/lib/i18n.ts`), versión `0.11.0` en `pyproject.toml` y documentación sincronizada en español, inglés y portugués de Brasil; validación: **109 pruebas Python**, **21 pruebas React (`Vitest`)** y **34 casos DOM**.

## 0.10.0 — 2026-11-28

- Refinamiento de los 39 sprites SVG originales (`data:image/svg+xml`, `viewBox="0 0 24 24"` y contornos oscuros `#090d16` sobre 45 selectores `.icon-*` con alias) en `frontend/src/styles/sprites.css`, retirando `image-rendering: pixelated` en `globals.css`, con cero etiquetas `<img>` y CSP intacta.
- Streaming de tokens en vivo mediante SSE en `POST /api/chat/stream` (`text/event-stream; charset=utf-8` con eventos `delta`, `tool`, `done` y `error` sanitizado; validación de origen/Host/Sec-Fetch-Site/CSRF, payload y bloqueo no bloqueante `409` antes de abrir cabeceras SSE; limpieza de `active_tools` y liberación del lock en `finally`), `on_delta` sobre `response.output_text.delta` en `inference.py`, y respaldo automático del frontend a `POST /api/chat` ante `404`/`405`.
- Soporte multiidioma para interfaz React y respuestas del agente en español (`es`), inglés (`en`) y portugués de Brasil (`pt-BR`): catálogo `frontend/src/lib/i18n.ts`, selector `#language-select` en `TopAppBar.tsx`, endpoint `POST /api/language` (con CSRF y bloqueo `409`), persistencia atómica en `.auth/settings.json`, exposición de `language` en `GET /api/status` y directivas de idioma `LANGUAGE_DIRECTIVES` en `inference.py` conservando `es` por defecto y el protocolo SIWC.
- Versión `0.10.0` en `pyproject.toml`; documentación sincronizada en español, inglés y portugués de Brasil; validación: **106 pruebas Python**, **19 pruebas React (`Vitest`)** y **34 casos DOM**.

## 0.9.0 — 2026-11-28

- Persistencia multi-conversación local en `memories.sqlite3` (`chat_threads` y `chat_messages` con `PRAGMA foreign_keys = ON`, borrado en cascada `ON DELETE CASCADE`, retención de hasta 60 mensajes por hilo, envío de los últimos 12 al modelo, restauración del hilo más reciente al iniciar y título automático a partir del primer mensaje).
- Endpoints `GET /api/conversations`, `POST /api/conversations`, `POST /api/conversations/select` y `POST`/`DELETE /api/conversations/delete`, además de barra de conversaciones (`Seleccionar conversación`, `Nueva`, `Eliminar`) en `ChatView.tsx` y limpieza del hilo activo mediante `/limpiar`.
- Edición directa *inline* de notas existentes (`update_memory` en `memory_db.py` con detección de duplicados y reindexado FTS5, `POST /api/memories/update` y controles `Editar` / `Guardar cambios` / `Cancelar` en `NotesSheet.tsx`).
- Métricas discretas por consulta (`duration_ms`, `rounds`, `tools_count` y tokens de entrada/salida/total extraídos de `response.completed` cuando están disponibles) dentro del desplegable cerrado por defecto en `MessageBubble.tsx`, conservando el protocolo SIWC y los callbacks previos.
- Mutaciones protegidas por loopback, `Host`/`Origin`/`Sec-Fetch-Site`, CSRF y bloqueo `409` durante el chat; versión `0.9.0` en `pyproject.toml`.
- Documentación sincronizada en español, inglés y portugués de Brasil; validación: **102 pruebas Python**, **15 pruebas React (`Vitest`)** y **34 casos DOM**.

## 0.8.1 — 2026-11-28

- Tipografía del frontend actualizada a `Chakra Petch` y `Plus Jakarta Sans` (retirada `Pixelify Sans`) para mejorar la legibilidad de encabezados, niveles y controles sin modificar la CSP.
- Textos de interfaz e indicadores de turno sin tecnicismos internos; el chat agrupa las herramientas ejecutadas en un desplegable cerrado por defecto (`Consultas realizadas (N)`) con etiquetas legibles en español, iconos y aviso `· sin datos`.
- Transiciones y estados *hover* suavizados (`180–200 ms`) en botones, tarjetas, filas y rotación de chevrón, respetando `prefers-reduced-motion: reduce`.
- Las cinco secciones principales (`Habilidades`, `Farming & Birdhouses`, `Misiones & Logros`, `Oráculo GE & Wiki` y `Notas y objetivos`) son colapsables, abren por defecto y mantienen `forceMount` para preservar los IDs semánticos en el HTML prerenderizado.
- `Farming & Birdhouses` separa los cultivos activos en `Herb patches`, `Tree patches` y `Otros cultivos`, con `Birdhouses` en su propio bloque con conteos.
- Documentación sincronizada en español, inglés y portugués de Brasil, eliminando la nota obsoleta sobre `pywebview` pendiente en Fase 7B.
- Validación: 96 pruebas Python, 12 pruebas React (`Vitest`) y 34 casos DOM.

## 0.8.0 — 2026-11-11

- Ventana nativa pywebview con Edge WebView2 en Windows, inicialmente 440×860; cierre con apagado del servidor y liberación del puerto.
- Pin siempre visible y cambio entre Sidekick 440×860 y escritorio 1180×860 desde React y la interfaz legacy, incluso durante el chat y sin inferencia.
- WindowController thread-safe y GET/POST `/api/window`, con validación, errores sanitizados y protecciones CSRF/Origin/Host/Sec-Fetch-Site; estado incluido en `/api/status`.
- `--browser` fuerza el navegador externo; fallback automático si el motor nativo no inicia. Controles nativos deshabilitados en navegador.
- Documentación sincronizada en español, inglés y portugués; dependencia Windows `pywebview>=5.3,<7`.
- Validación: 96 pruebas Python, nueve React y 34 casos DOM; apertura, Pin, cambio de tamaño y cierre comprobados también con WebView2 real y datos ficticios.

## 0.7.0 — 2026-11-11

### Añadido

- Frontend principal modular en React 19, TypeScript, Vite y Tailwind v4, con componentes shadcn/ui obtenidos mediante la CLI oficial, Radix UI y Vaul. Dependencias reales y lockfile reproducible.
- Barra superior con perfil, modelo y accesos; navegación inferior Chat/Personaje/Progreso/Oráculo/Notas en ventanas estrechas y layout dividido desde 1024 px.
- Banco modal, bloques secundarios plegables, Markdown seguro y conservación de formularios al navegar; 39 sprites SVG conservados.
- HTML inicial prerenderizado e hidratación React, manteniendo IDs semánticos y compatibilidad de las rutas `/app.js` y `/app.css`.
- Servicio de assets con resolución estricta dentro de `frontend/dist/`, extensiones/MIME permitidos y la misma CSP/CSRF/origen. Fallback legacy cuando no hay build completo.
- Assets compilados incluidos al construir una wheel; Node se necesita para desarrollo y compilación, no para usar el bundle empaquetado.
- Plantilla MCP local ignorada por Git y documentación de su activación. No había conexión MCP disponible: se utilizó la CLI oficial.
- Ocho pruebas React, tres pruebas Python de assets/seguridad/fallback, conservando 33 casos DOM legacy: 87 pruebas Python en total.
- Verificación visual en escritorio y ventana estrecha con datos ficticios; regresión del chat cubierta por prueba y navegador.

### Conservado / pendiente

- Los siete módulos protegidos y el protocolo SIWC permanecen intactos; sin cambios de endpoints de inferencia ni de credenciales.
- Ventana nativa pywebview y Always-on-Top pendientes para Fase 7B.
- README en tres idiomas y exportación local del código sincronizados.

## 0.6.0 — 2026-11-11

### Añadido

- Etapas y contadores de Farming/Birdhouses actualizados cada segundo a partir de `readyAt`; tarjetas verdes al vencer, conservando `DEAD` y sin inventar fechas ausentes.
- Panel Dailies con entradas desbloqueadas, progreso exportado y estado pendiente/reclamado, sin deducir resets de calendario.
- Creación manual de notas SQLite por `POST /api/memories`, con CSRF, validación, detección de duplicados y bloqueo 409 durante el chat.
- Búsqueda FTS5 por `GET /api/memories?q=...`, debounce de 180 ms, descarte de respuestas atrasadas y conservación de borradores ante errores.
- Oráculo directo GE/Wiki mediante `/api/ge` y `/api/wiki`, clientes inyectables, precios con antigüedad y campos ausentes, extractos y enlaces restringidos al dominio HTTPS de OSRS Wiki.
- Cinco pruebas Python y siete casos DOM nuevos: 84 pruebas Python y 33 casos DOM en total. Comprobación visual con datos ficticios y base SQLite temporal.
- README sincronizados en tres idiomas y exportación local del código actualizada.

### Conservado

- Las funciones nuevas no llaman al modelo ni modifican el historial; GE/Wiki sí requieren las APIs públicas existentes.
- `auth.py`, `state_monitor.py`, `tools.py`, `wiki_client.py`, `memory_db.py`, `inference.py` y `launcher.py` intactos.
- Los 41 IDs previos conservan su orden relativo; CSP, loopback, Host/Origin, Sec-Fetch-Site, CSRF y protocolo SIWC conservados.

## 0.5.1 — 2026-11-11

### Cambiado

- Identidad visible de la interfaz a RuneScribe, con título OSRS HUD & Wiki y textos funcionales para consultas, notas, objetivos y estado.
- Retirados eslóganes, etiquetas promocionales y estilos de las etiquetas eliminadas; conservados iconos, tema y controles.
- Modelo activo como `Modelo: <slug>`, indicador `Preparando respuesta…` y badge de búsqueda `LOCAL`.
- README sincronizados en tres idiomas y exportación local del código actualizada; paquete, comandos y repositorio conservan sus nombres.
- Prueba contra la reintroducción de los eslóganes; 79 pruebas Python y 26 casos DOM.

### Conservado

- Los ocho módulos protegidos (`auth.py`, `state_monitor.py`, `tools.py`, `wiki_client.py`, `memory_db.py`, `inference.py`, `launcher.py`, `web_app.py`) intactos.
- IDs, atributos data-*, roles ARIA, herramientas, autenticación y protocolo SIWC sin cambios.

## 0.5.0 — 2026-11-10

### Añadido

- Tema Obsidian Runic Slate & Amber Gold con tipografía Pixelify Sans/Chakra Petch/Plus Jakarta Sans, alternativas del sistema, paneles biselados y diseño adaptable con movimiento reducido.
- 39 sprites SVG originales en CSS, incluyendo las 24 habilidades, recursos y slots de equipo; `data-skill`, `.skill-max` e iconografía para las siete herramientas.
- Explorador de progreso situado tras el banco, con cuatro botones de filtro inmediato y estados de misión coloreados.
- Respaldo en memoria del navegador tras fallos de `/api/progress`, marcado como parcial y con edad del reporte; solo utiliza el subconjunto previamente recibido por `/api/status`.
- Tres pruebas Python nuevas y siete casos DOM nuevos: 79 pruebas Python y 25 casos DOM en total. Comprobación visual con datos ficticios en escritorio y pantalla estrecha.
- README sincronizados en tres idiomas y exportación local del código actualizada.

### Corregido

- Las categorías vacías no muestran encabezados redundantes junto a resultados de otra categoría.
- Rechazos HTTP 403 con cuerpos pequeños: se descartan bytes de forma acotada antes de cerrar para evitar reinicios intermitentes de conexión en Windows; las validaciones y el bloqueo de mutaciones siguen activos.

### Seguridad y compatibilidad

- CSP ampliada exclusivamente para estilos/fuentes de Google Fonts y sprites `data:`; sin scripts externos ni `unsafe-inline`.
- Loopback, Host, Origin, Sec-Fetch-Site, CSRF y `Cache-Control: no-store` conservados.
- `auth.py`, `state_monitor.py`, `tools.py`, `wiki_client.py`, `memory_db.py`, `inference.py` y `launcher.py` intactos; protocolo SIWC sin cambios.

## 0.4.3 — 2026-11-10

### Añadido

- `GET /api/progress` con búsqueda, categoría y estado validados; consulta en RAM sin inferencia ni cambios del historial.
- Explorador de misiones, Achievement Diaries y Combat Achievements en Equipo & Progreso, con debounce de 180 ms, selectores inmediatos y descarte de respuestas fuera de orden.
- Resumen de tiers de diarios por región; limpieza al quedar indisponible la instantánea.
- Resultados con estados, cantidades y avisos de truncamiento (40 misiones, 30 tareas por diario, 25 tareas de combate), construidos con nodos DOM seguros.
- Cuatro pruebas Python y seis casos DOM nuevos: 76 pruebas Python y 18 casos DOM en total.
- README sincronizados en tres idiomas y exportación local del código actualizada.

### Conservado

- Los siete módulos protegidos, el protocolo SIWC, las validaciones HTTP y CSP/CSRF permanecen sin cambios.
- Los detalles de tareas de combate siguen requiriendo texto de búsqueda; `in_progress` aplica a misiones.

## 0.4.2 — 2026-11-10

### Añadido

- Buscador de banco e inventario en RAM con debounce de 180 ms, límite de 100 caracteres, 30 resultados del banco y descarte de respuestas atrasadas; no utiliza inferencia.
- `GET /api/bank`, `GET /api/models` y `POST /api/model`, con catálogo cacheado por sesión, validación de slugs, CSRF y bloqueo durante una respuesta.
- Selector de modelo en el chat con persistencia en `.auth/settings.json`; si falla la escritura, se mantiene el modelo anterior. Catálogo inaccesible: selector oculto sin error intrusivo.
- Polling de estado cada 600 ms durante el turno, limpiado siempre al terminar o fallar.
- Cinco pruebas Python nuevas y cinco pruebas JavaScript nuevas (12 casos DOM en total).
- README sincronizados en tres idiomas y exportación local del código actualizada.

### Conservado

- `auth.py`, `state_monitor.py`, `tools.py`, `wiki_client.py`, `memory_db.py`, `inference.py` y `launcher.py` intactos.
- CSP estricta, CSRF/origen, creación segura de nodos DOM y protocolo SIWC.

## 0.4.1 — 2026-11-10

### Añadido

- Pestaña Equipo & Progreso con equipo ocupado, ofertas GE, Slayer, misiones, Combat Achievements y KC.
- `busy` y `active_tools` en `/api/status`, protegidos por un lock independiente para permitir polling durante una respuesta.
- Indicador del chat que muestra herramientas ya ejecutadas; limpieza al terminar, fallar o limpiar historial.
- Listas y encabezados Markdown con nodos DOM seguros, sin párrafos vacíos redundantes y preservando bloques de código.
- Navegación de las tres pestañas mediante teclado, pruebas de progreso concurrente y siete pruebas JavaScript de renderizado seguro.

### Corregido

- Eliminada la instrucción contradictoria de SYSTEM que pedía comprobar nombres de timestamps; la validación del estado es interna.

### Conservado

- `auth.py`, `state_monitor.py`, `tools.py`, `wiki_client.py`, `memory_db.py` y `launcher.py` intactos.
- CSP, CSRF, loopback, construcción segura de nodos DOM y protocolo SIWC sin cambios.


## 0.4.0 — 2026-11-09

### Añadido

- Interfaz local de estilo OSRS con HUD actualizado cada tres segundos, skills, farming, birdhouses, chat y gestión de memorias.
- API loopback con validación Host/Origin, CSRF por sesión, respuestas sin caché y chat serializado.
- Chips de herramientas y pies discretos de tiempo relativo en UI y consola.
- Empaquetado editable con `osrs-companion` y `osrs-companion-ui`; UI por defecto, `--cli`, `--ui` y `--port`.
- Instalador idempotente `--install-path` que genera lanzadores absolutos y añade un directorio bin al PATH del usuario Windows.
- Pruebas de endpoints, origen/CSRF, puertos ocupados, tiempos relativos y lanzadores.

### Cambiado

- Instrucciones del agente para contestar de forma concisa y no recitar timestamps salvo petición explícita o estado no disponible.
- El respaldo entre las dos rutas históricas de estado elige el archivo más reciente por `st_mtime_ns`; la ruta explícita o guardada conserva su prioridad.
- `patches_propuestos.md` y lanzadores generados con rutas personales excluidos de Git.
- README sincronizados en español, inglés y portugués de Brasil, y exportación local del código actualizada.


## 0.3.0 — 2026-11-09

### Añadido

- `list_memories(limit=20)` y `delete_memory(memory_id)` con validación estricta de enteros y SQL parametrizado.
- Comandos locales `/estado`, `/memorias` y `/olvidar ID`, sin inferencias ni entradas en el historial del modelo.
- Persistencia atómica de la ruta válida del personaje y el modelo seleccionado en `.auth/settings.json`.
- Precedencia CLI > preferencias guardadas > valores de respaldo, con recuperación ante configuración corrupta o rutas/modelos no disponibles.
- Visibilidad del nombre validado de cada herramienta y callback opcional `on_tool_call(tool_name, ok_status)` en `answer`.
- Pruebas de comandos locales, ciclo de vida de memorias, preferencias de inicio, callbacks y compatibilidad.

### Conservado

- `auth.py`, `state_monitor.py`, `tools.py` y `wiki_client.py` sin cambios.
- Siete herramientas y protocolo SIWC intactos; el callback es local y no modifica el payload de Responses.
- La interfaz continúa siendo de consola; no incluye todavía API local ni GUI.


## 0.2.1 — 2026-11-09

### Corregido

- Farming selecciona parches activos antes de limitar a 25; informa activos, vacíos omitidos y total de parches.
- Birdhouses estructuradas pequeñas se conservan completas; fixtures y formatos anteriores siguen siendo compatibles.
- Extractos de wiki resuelven redirecciones y amplían introducciones menores de 250 caracteres con las primeras secciones, sin superar 2.500 bytes.

### Añadido

- Mundo y quick prayers; oraciones desbloqueadas y resúmenes de KC, actividades, minijuegos, POH, transporte y ubicación entre los extras de estadísticas.
- Hasta ocho ofertas personales del Grand Exchange en consultas de banco/all.
- Categoría `combat_achievements`: resumen por tier y hasta 25 tareas filtradas, nunca el catálogo completo.
- Pruebas adicionales con fixtures estructurados como Character Snapshot y documentación sincronizada en tres idiomas.

### Conservado

- `auth.py` e `inference.py` sin modificaciones; siete herramientas y protocolo SIWC intactos.


## 0.2.0 — 2026-11-09

### Añadido

- Siete herramientas en el namespace `osrs`: estadísticas, objetos, misiones/diarios, precios, wiki y dos funciones de memoria.
- Consultas granulares sobre la caché RAM con metadatos de actualización y errores sin datos antiguos.
- Banco limitado a 30 coincidencias, misiones a 40 y tareas de diarios a 30 por región.
- Resumen de liquidez en Coins y Platinum tokens, inventario y equipo.
- Precios mediante la API de OSRS Wiki, con hasta cinco coincidencias y mapping en RAM durante seis horas.
- Búsqueda de OSRS Wiki con tres enlaces e introducción en texto plano, acotada a unos 2.5 KB.
- Cliente HTTP público separado de la sesión de OpenAI y con User-Agent descriptivo.
- Pruebas de filtros sobre bancos grandes, las siete rutas, esquemas, caché, APIs y errores.

### Cambiado

- Eliminada la herramienta que enviaba el JSON completo al modelo; `snapshot()` se conserva solo para uso local.
- FTS5 tokeniza las consultas Unicode, busca con AND y usa OR si no hay resultados; mantiene deduplicación y límite de ocho memorias.
- El agente consulta precios antes de estimarlos y verifica mecánicas/requisitos en la wiki cuando necesita información externa.
- README en español, inglés y portugués de Brasil sincronizados con las nuevas capacidades.

### Conservado

- `auth.py` sin modificaciones.
- Lógica de `sse_events`, `response_round` y `answer` intacta, incluidos límites de rondas y llamadas.


## Documentación — 2026-11-09

- Añadidas traducciones completas al inglés y portugués de Brasil, con navegación entre idiomas.
- Español conservado como documentación principal; traducciones sincronizadas en el mantenimiento.

- Identificado **Character Snapshot** como plugin exportador de RuneLite.
- Aclarado que el usuario elige la carpeta de exportación en el plugin.
- Corregidos los ejemplos para utilizar `<nombre_del_personaje>.json` y una ruta explícita mediante `--state-file`.
- Eliminadas del README las suposiciones de una carpeta automática y un nombre de personaje fijo.

## 0.1.0 — 2026-11-09

Primera iteración del agente interactivo de OSRS.

### Incluido

- Consola Python con autenticación Sign in with ChatGPT.
- OAuth loopback, PKCE, validación de identidad y credenciales protegidas con DPAPI.
- Requests a Responses API con streaming y almacenamiento remoto deshabilitado.
- Monitor watchdog con caché en memoria y manejo de reemplazos del JSON.
- Memorias persistentes y búsqueda por frase con SQLite FTS5.
- Tres herramientas locales y ciclo de invocación con validación de argumentos.
- Límites de rondas y llamadas; protección frente a llamadas duplicadas por ID.
- Pruebas automatizadas, ejemplo ficticio y documentación de instalación.

### Corregido

- Lectura del archivo real del personaje mediante `--state-file`.
- Límite de lectura ampliado a 1 MiB.
- Compatibilidad con SSE válido cuando la conexión omite `Content-Type`.

### Pendiente

- Consulta selectiva del estado para reducir el contexto enviado al modelo.
- Fuentes web de OSRS y precios actuales.
