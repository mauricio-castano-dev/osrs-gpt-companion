<div align="center">

# ⚔️ RuneScribe

**Español** · [English](README.en.md) · [Português (Brasil)](README.pt-BR.md)

**HUD local de OSRS, consultas de Wiki y seguimiento de objetivos.**

Un asistente para **Old School RuneScape**, con interfaz local de estilo OSRS y consola, construido en Python,
con estado exportado por el plugin **Character Snapshot** de RuneLite, memoria local y herramientas que el modelo
puede consultar durante la conversación.

![Estado](https://img.shields.io/badge/estado-prototipo-orange)
![Python](https://img.shields.io/badge/Python-3.11%2B-3776AB?logo=python&logoColor=white)
![Plataforma](https://img.shields.io/badge/plataforma-Windows-0078D4)
![Memoria](https://img.shields.io/badge/memoria-SQLite%20FTS5-003B57?logo=sqlite&logoColor=white)

[Inicio rápido](#-inicio-rápido) · [Funcionamiento](#-cómo-funciona) · [Herramientas](#-herramientas-del-agente) · [Próximos pasos](#-próximos-pasos)

</div>

---

## 🎮 ¿Qué puedes hacer?

Conversa sobre tu progreso y conserva tus preferencias entre sesiones:

> «Recuerda que quiero conseguir Quest Cape y prefiero evitar Wilderness.»
>
> «Revisa mis habilidades y misiones. ¿Qué objetivo debería completar después?»
>
> «¿Qué había guardado sobre Dragon Slayer?»
>
> «Consulta el precio de Abyssal whip y verifica los requisitos de Dragon Slayer II en la wiki.»

- **Estado actualizado y filtrado:** observa el JSON de **Character Snapshot** con `watchdog` y consulta solo los datos necesarios.
- **Memoria persistente:** guarda metas y preferencias en SQLite FTS5, con búsqueda flexible por tokens.
- **Siete herramientas:** consultas granulares del personaje, precios del Grand Exchange, OSRS Wiki y memoria persistente.
- **Sign in with ChatGPT:** autenticación OAuth local con PKCE, renovación de tokens y almacenamiento cifrado mediante Windows DPAPI.
- **Responses API:** transporte HTTP/SSE, con `store: false` y `stream: true`.

**La aplicación se ejecuta en tu PC; la inferencia se realiza en OpenAI.** El estado
y las memorias que consulta el modelo se envían como contexto de esas solicitudes.
Las herramientas del personaje envían resultados filtrados, nunca el JSON completo.
Las búsquedas de wiki y nombres de objetos se envían a las APIs públicas de OSRS Wiki.

La documentación está disponible en español, inglés y portugués de Brasil.
La interfaz web y las respuestas del agente admiten `es`, `en` y `pt-BR` mediante
`#language-select` (`POST /api/language`, guardado en `.auth/settings.json`);
los comandos, los mensajes de consola y el idioma predeterminado siguen en español.

## 🚀 Inicio rápido

### Requisitos

- Windows y Python **3.11 o posterior**.
- Node.js **24** y npm para compilar el frontend desde fuentes; no son necesarios para usar una wheel que ya incluya el bundle.
- Git, para clonar el proyecto.
- Una cuenta elegible de ChatGPT con permiso para usar su plan mediante SIWC.
- RuneLite con el plugin **Character Snapshot** instalado y habilitado. Este repositorio no instala el plugin.
- El archivo JSON del personaje generado por Character Snapshot en la carpeta que elijas.

### Instalación

En PowerShell:

```powershell
git clone https://github.com/mauricio-castano-dev/osrs-gpt-companion.git
Set-Location osrs-gpt-companion

python -m venv .venv
Push-Location frontend
npm ci
npm run build
Pop-Location
.\.venv\Scripts\python.exe -m pip install -e .
.\.venv\Scripts\python.exe main.py --install-path
```

No hace falta activar el entorno ni configurar `OPENAI_API_KEY`.

### Abre la aplicación desde cualquier carpeta

Tras instalar los lanzadores, **abre una terminal nueva** para que Windows cargue
el PATH actualizado. Desde cualquier carpeta puedes usar:

```powershell
osrs-companion
osrs-companion-ui
osrs-companion --cli
```

`osrs-companion` abre una ventana nativa por defecto; `--browser` fuerza el navegador. `--cli` mantiene
el chat de consola. También puedes hacer doble clic en `osrs-companion-ui.cmd`
en la carpeta del proyecto. Los lanzadores usan rutas absolutas al Python de
`.venv` y a `main.py`; se instalan también en `%LOCALAPPDATA%\OSRSGPTCompanion\bin`.
El instalador añade esa carpeta al PATH del usuario de forma idempotente, sin
eliminar sus otras entradas. Si mueves el proyecto, vuelve a ejecutar la instalación.

### Configura Character Snapshot y conecta tu personaje

1. En RuneLite, instala y habilita el plugin **Character Snapshot**.
2. Cuando el plugin pregunte por la carpeta de exportación, selecciona la que quieras utilizar. **La carpeta la eliges tú**; no hay que asumir una ubicación automática dentro de `.runelite`.
3. Localiza el JSON generado por el plugin. Su nombre es **el nombre del personaje seguido de `.json`**, no un nombre fijo del proyecto.
4. Ejecuta el asistente con `--state-file`, indicando la ruta completa a ese archivo.

Por ejemplo, si eliges `C:\OSRS\Snapshots` y tu personaje se llama
`ExamplePlayer`, el archivo será `C:\OSRS\Snapshots\ExamplePlayer.json`:

```powershell
osrs-companion --state-file 'C:\OSRS\Snapshots\ExamplePlayer.json'
```

Sustituye tanto la carpeta como `ExamplePlayer` por los valores de tu exportación.
El nombre del archivo no se deduce del usuario de Windows, del usuario de GitHub
ni del nombre del repositorio. Para varios personajes, indica el JSON del que
quieras consultar en cada sesión. Usa las comillas también si la ruta o el nombre
contienen espacios.

El primer uso abre el navegador para iniciar sesión y autorizar el uso del plan.
La elegibilidad, los modelos y los límites dependen de la cuenta y de los permisos concedidos.

Para comprobar la instalación con **datos ficticios**, sin iniciar sesión:

```powershell
osrs-companion --check-state --state-file .\examples\player.example.json
```

Los datos de `examples/player.example.json` son ficticios y solo sirven para
probar la instalación. Para usar tu estado real por primera vez, pasa `--state-file`
apuntando al archivo `<nombre_del_personaje>.json` de la carpeta elegida en
Character Snapshot. La última ruta válida que indiques queda guardada para futuros inicios.

## 🧭 Cómo funciona

```mermaid
flowchart LR
    R[Character Snapshot · JSON del personaje] --> W[Monitor watchdog]
    W --> C[Estado en memoria]
    U[Tu consulta] --> A[Chat UI o consola · Responses API]
    A --> T[Herramientas locales]
    T --> C
    T <--> M[(SQLite FTS5)]
    T --> E[OSRS Wiki · precios y búsqueda]
    T --> A
    A --> F[Respuesta y pie sutil de actualidad]
```

1. Character Snapshot exporta los datos a la carpeta elegida. El monitor carga el JSON indicado y actualiza la caché cuando detecta cambios, incluidos reemplazos completos.
2. Tu mensaje se envía al modelo junto con las instrucciones y los esquemas de herramientas.
3. El modelo puede solicitar una o varias funciones. Python valida los argumentos y ejecuta únicamente las funciones permitidas.
4. Los resultados filtrados, recuerdos o datos externos vuelven al modelo mediante `function_call_output`, asociado al `call_id` original. El JSON completo del personaje no se envía al modelo.
5. El ciclo continúa hasta una respuesta final, con límites de **8 rondas** y **24 llamadas** por turno.

Los cambios del archivo actualizan la caché; las consultas al modelo se realizan
durante tus turnos de chat. El monitor observa la última exportación disponible de Character Snapshot;
no comprueba por sí mismo que RuneLite siga conectado.

## 🛠 Herramientas del agente

Las funciones se agrupan en el namespace `osrs`, con esquemas JSON estrictos.

| Herramienta | Propósito |
| --- | --- |
| `query_player_stats` | Habilidades, mundo, quick prayers y vitales; extras opcionales de farming activo, birdhouses, oraciones desbloqueadas, KC, POH, transporte y minijuegos. |
| `query_player_bank` | Buscar objetos y consultar equipo y liquidez; `source=all` o `bank` incluye hasta ocho ofertas personales del GE. |
| `query_quests_and_diaries` | Misiones, diarios y `combat_achievements`: resumen por tier y hasta 25 tareas de combate solo con una búsqueda específica. |
| `check_ge_price` | Consultar precios observados del Grand Exchange y la fecha de cada observación. |
| `search_osrs_wiki` | Buscar páginas de OSRS Wiki y consultar una introducción verificable con su enlace. |
| `save_agent_memory` | Guardar metas, preferencias y planes expresados por el usuario. |
| `recall_agent_memory` | Recuperar recuerdos mediante palabras clave, primero con AND y después con OR. |

La búsqueda de memoria usa **tokens Unicode seguros**. Primero exige todos
los términos (`AND`); si no hay resultados, busca cualquiera (`OR`). Las palabras
no necesitan estar juntas. Devuelve hasta ocho recuerdos ordenados por relevancia
y fecha: el agente debe revisar las coincidencias parciales.

Las consultas de personaje trabajan sobre la caché en RAM. Los resultados incluyen
`ok`, marcas de actualización y límites: hasta **30 objetos del banco**, **40
misiones** y **30 tareas por región**. Una búsqueda vacía no enumera el banco;
los diarios sin búsqueda solo muestran el estado de sus tiers. Los campos ausentes
se distinguen de un valor conocido de cero.

Los precios provienen de la API de OSRS Wiki, con hasta cinco coincidencias y
sus timestamps; el catálogo de objetos se guarda en RAM durante **seis horas**.
La búsqueda de wiki devuelve hasta tres enlaces y la introducción de la primera
página en texto plano, dentro de **2.500 bytes** en total. Sigue redirecciones;
si la introducción tiene menos de 250 caracteres, consulta también las primeras
secciones. El extracto puede no incluir todos los requisitos o tablas de drops. Las llamadas
usan un `User-Agent` descriptivo y una sesión sin credenciales de OpenAI.


### Farming y progreso adicional

Con `include_slayer_and_timers=true`, farming filtra primero los parches activos:
omite `EMPTY`, `Weeds` y `Compost Bin`, y devuelve hasta **25 parches**, con
`active_count`, `empty_omitted_count`, `total_patches` y `truncated`. Así no se
ocultan cultivos `HARVESTABLE`, `DEAD` o `GROWING` detrás de parches vacíos.
Hasta ocho birdhouses estructuradas se conservan completas. Los formatos de
timers anteriores mantienen el resumen genérico de hasta 12 entradas.

Los extras incluyen `killCounts`, `activityCounts`, `minigamePoints`, `house`,
`transport` y `location`; las oraciones desbloqueadas se exponen en `prayers`,
fuera de `player`. Las ofertas del GE son las del personaje exportadas por
Character Snapshot: no reemplazan la consulta de precios actuales de mercado.

Para Combat Achievements usa `category="combat_achievements"`. Sin `search_term`
solo se devuelve el resumen de seis tiers y puntos. Con un término por tarea,
monstruo o tier se devuelven hasta **25 tareas**, respetando `status_filter`.
`category="all"` también incluye ese resumen. Nunca se envía el catálogo completo.

## ⌨️ Comandos

| Comando | Acción |
| --- | --- |
| `/salir` | Cierra la consola y conserva la sesión de autenticación. |
| `/estado` | Muestra un resumen local del personaje, actualización, GP y parches activos; no llama al modelo. |
| `/memorias` | Lista las últimas 20 memorias con sus IDs y fechas, sin consultar al modelo. |
| `/olvidar ID` | Elimina una memoria local por ID y confirma si existía; no llama al modelo. |
| `/limpiar` | Limpia el historial de chat en memoria; conserva los recuerdos de SQLite. |
| `/uso` | Abre los controles de uso de ChatGPT. |
| `/logout` | Intenta revocar la sesión y elimina los tokens locales. |

```powershell
# Iniciar sesión o reautorizar
osrs-companion --login

# Ver los modelos disponibles para tu cuenta
osrs-companion --models

# Elegir un modelo y el archivo del personaje
osrs-companion --model SLUG --state-file 'C:\OSRS\Snapshots\ExamplePlayer.json'

# Comprobar el JSON sin consultar al modelo
osrs-companion --check-state --state-file 'C:\OSRS\Snapshots\ExamplePlayer.json'
```


### Comandos locales y preferencias de inicio

`/estado` muestra cinco líneas con `ok`, `lastUpdated`, nombre, nivel de combate,
mundo, GP equivalentes de banco/inventario y parches activos de farming. Si el
estado no está disponible, lo indica y evita mostrar datos antiguos como actuales.
`/memorias` muestra `[#id] (created_at) tema: contenido`; `/olvidar 3` elimina
la memoria con ID 3 o avisa si no existe. Estos comandos no generan inferencias
ni se añaden al historial enviado al modelo. El catálogo de modelos y la
autenticación todavía pueden consultar la red al iniciar la aplicación.

Las opciones explícitas `--state-file` y `--model` tienen prioridad sobre las
guardadas en `.auth/settings.json`. Solo se guarda una ruta cuyo JSON haya
cargado correctamente; `--check-state --state-file ...` también permite guardarla
sin consultar OpenAI. El modelo se guarda tras comprobar que está en el catálogo.
Si una ruta guardada deja de existir, se usa la ruta predeterminada de respaldo;
si un modelo guardado ya no está disponible, se elige el primero del catálogo.
Las opciones de respaldo no reemplazan tus preferencias guardadas. Una
configuración corrupta se ignora y puede reemplazarse con opciones válidas.

Después de seleccionar la ruta y el modelo, puedes iniciar con:

```powershell
osrs-companion
```

### Visibilidad de herramientas y gancho para interfaz

La consola muestra `[Consultando herramienta: query_player_stats]` con el nombre
validado de cada llamada nueva. `answer(question, model, history, router,
on_tool_call=None)` acepta un observador opcional con `(tool_name, ok_status)`
después de ejecutar la función. Los errores estructurados notifican `False`;
un guardado duplicado ya satisfecho sigue siendo exitoso. Los nombres desconocidos
se muestran como herramienta local y notifican `local`. No se registran argumentos.
Una llamada repetida con el mismo ID no vuelve a ejecutar ni notificar la función.
Si el observador falla, se informa y el turno continúa. La interfaz OSRS utiliza este callback para los chips de herramientas de cada respuesta.

### Interfaz OSRS y tiempo del reporte

El HUD muestra personaje, combate, mundo, Quest Points, GP, habilidades, farming
y birdhouses. Se actualiza cada **3 segundos** mediante la API local sin consultar
al modelo. Los cultivos listos aparecen en verde, los que crecen en ámbar y los
muertos en rojo. La pestaña de memorias permite olvidar un registro con `✕`.

El chat admite texto con formato sencillo, enlaces, bloques de código, chips de
herramientas, Enter para enviar y Shift + Enter para otra línea. El botón de
limpiar reinicia el historial y conserva las memorias SQLite. Las respuestas
deben ser concisas; los timestamps quedan fuera del texto del modelo, salvo que
los preguntes expresamente o el estado no esté disponible. La consola añade un
pie tenue `↳ Instantánea: hace 8 s`; la UI usa texto pequeño al 50–55 % de opacidad.

Por defecto se usa `http://127.0.0.1:8765`; si está ocupado se elige un puerto
libre. Puedes elegirlo con `--port 9000` o usar `--port 0` para asignación automática.
El servidor acepta exclusivamente conexiones loopback, valida Host y Origin,
exige un token CSRF de sesión para POST/DELETE y no habilita CORS externo.
No expongas esta interfaz de escritorio mediante reenvío de puertos.

| Endpoint local | Acción |
| --- | --- |
| `GET /api/status` | Estado filtrado en RAM, modelo, idioma (`language`), ruta y tiempo relativo; sin inferencia. |
| `GET /api/memories` | Últimas 30 notas; con `?q=...`, hasta ocho resultados FTS5. |
| `POST /api/memories` | Guarda `{ "tema": "...", "contenido": "..." }`, con CSRF. |
| `GET /api/ge?q=...` | Precios GE directos, sin modelo. |
| `GET /api/wiki?q=...` | Extracto y enlaces de Wiki, sin modelo. |
| `POST /api/memories/update` | Edita `{ "id": 3, "tema": "...", "contenido": "..." }`, con CSRF y detección de duplicados. |
| `POST /api/memories/delete` | Elimina `{ "id": 3 }`, con token CSRF. |
| `GET /api/conversations` | Lista hilos de chat (fijados primero, con `?q=...` opcional) y mensajes del hilo activo o `?thread_id=N`. |
| `POST /api/conversations` | Crea una nueva conversación persistente, con CSRF. |
| `POST /api/conversations/draft` | Entra en modo borrador limpio (`active_id: null`, historial vacío) sin crear fila en SQLite, con CSRF y bloqueo `409`. |
| `POST /api/conversations/rename` | Renombra un hilo existente (`{ "id": 1, "title": "..." }`), con CSRF y bloqueo `409`. |
| `POST /api/conversations/pin` | Fija o desfija un hilo (`{ "id": 1, "pinned": true }`), con CSRF y bloqueo `409`. |
| `POST /api/conversations/select` | Cambia el hilo activo (`{ "id": 1 }`) y recarga su historial en RAM. |
| `POST` / `DELETE /api/conversations/delete` | Elimina un hilo y sus mensajes en cascada (`{ "id": 1 }`), con CSRF. |
| `GET /api/backup/export` | Exporta una copia JSON (`schema_version: 1`) de notas, hilos, metas y `ge_watchlist`, sin credenciales ni rutas; sin inferencia. |
| `POST /api/backup/import` | Importa una copia JSON de hasta 512 KiB en una transacción atómica omitiendo duplicados, con CSRF y bloqueo `409`. |
| `GET /api/session` | Resumen de progreso de sesión en RAM (tiempo, XP/h, niveles, GP, QP y KC); sin inferencia. |
| `POST /api/session/reset` | Reinicia la línea base de la sesión en RAM (`{}`), con CSRF; funciona durante el chat. |
| `GET /api/watchlist` | Lista hasta 20 objetos en `ge_watchlist` sin red; con `?refresh=1` consulta precios, impuesto GE del 2 %, margen, High Alch y alertas. |
| `POST /api/watchlist` | Añade `{ "item_name": "...", "target_buy": ..., "target_sell": ... }`, con CSRF y bloqueo `409`. |
| `POST` / `DELETE /api/watchlist/delete` | Elimina un objeto seguido (`{ "id": 1 }`), con CSRF y bloqueo `409`. |
| `GET /api/alch?q=...` | Calcula beneficio de High Alch por lanzamiento, ROI %, límite de 4 h y GP/h (1.200/h), con `&nature=...` opcional; sin modelo. |
| `GET /api/item-icon/<id>` | Proxy/caché local de iconos PNG de objetos OSRS (`1..99999`, máx. 64 KiB, LRU RAM + `.auth/icon-cache/`); sin inferencia. |
| `GET /favicon.ico` / `GET /icon.svg` | Icono nativo y favicon local de RuneScribe (`ui/runescribe.ico` y `ui/runescribe.svg`); sin inferencia. |
| `GET /api/goals` | Evalúa metas guardadas en RAM contra el snapshot activo (8 presets y 23 habilidades); sin inferencia. |
| `POST /api/goals` | Guarda una meta `preset` o `skill` (máx. 50) en `memories.sqlite3`, con CSRF y bloqueo `409`. |
| `POST` / `DELETE /api/goals/delete` | Elimina una meta guardada (`{ "id": 1 }`), con CSRF y bloqueo `409`. |
| `GET /api/state-files` | Lista el snapshot activo, rutas recientes y archivos vecinos válidos; sin inferencia. |
| `POST /api/state-files/select` | Cambia al snapshot `{ "path": "..." }`, valida el JSON y guarda `recent_state_files` en `.auth/settings.json`, con CSRF y bloqueo `409`. |
| `POST /api/language` | Guarda `{ "language": "es" \| "en" \| "pt-BR" }` en `.auth/settings.json`, con CSRF y bloqueo `409`. |
| `POST /api/chat/stream` | Envía `{ "message": "..." }` por SSE (`delta`, `tool`, `done`, `error`); el frontend usa `POST /api/chat` como respaldo ante `404`/`405`. |
| `POST /api/chat` | Consulta `{ "message": "..." }`; devuelve respuesta, herramientas, `metrics`, `thread` y tiempo del reporte. |

El historial del chat se serializa con un lock; una segunda consulta simultánea
devuelve 409. En la interfaz web, las conversaciones se guardan en
`memories.sqlite3` (hasta 60 mensajes por hilo; los últimos 12 se envían al modelo);
el modo `--cli` conserva el historial únicamente en memoria.
Las APIs y la página usan `Cache-Control: no-store`. Los tokens de OpenAI no se
entregan al navegador; el token CSRF es independiente y vive solo durante la sesión.


### Equipo, progreso y herramientas en vivo

En escritorio, el HUD tiene tres pestañas: **Habilidades & Runs**, **Equipo & Progreso** y
**Memorias**. La pestaña de progreso muestra slots ocupados de equipo, ofertas
personales del GE con cantidades/precio, maestro y tarea de Slayer, racha y
puntos, conteos de misiones, tiers de Combat Achievements y KC destacados. Los
datos ausentes se indican sin inventar valores; los paneles no muestran datos
antiguos como actuales si la instantánea no está disponible. Las pestañas se
pueden recorrer con las flechas, Home y End del teclado.

Durante una consulta, `POST /api/chat/stream` transmite en vivo los fragmentos de texto (`delta`) y los eventos `tool` tras ejecutarse cada herramienta mediante SSE, mientras que `GET /api/status` (con polling de 600 ms durante el turno) expone `busy` y `active_tools` para sincronizar el HUD y respaldar el modo `POST /api/chat`. El progreso se borra al terminar, fallar o limpiar el turno; los chips de la respuesta final permanecen.

El formato del chat agrupa listas con `-`, `*` o números en listas HTML, reconoce
encabezados `#`/`##`/`###`, conserva bloques de código e ignora líneas vacías
redundantes. Todo se construye con nodos DOM y texto, sin `innerHTML` para datos
del modelo o del personaje. La política CSP y los controles CSRF/origen se conservan.

### Banco instantáneo y modelo en caliente

En **Equipo & Progreso**, busca por nombre o itemId en **Banco & Inventario**.
La búsqueda espera 180 ms desde la última tecla y consulta `GET /api/bank?q=...`
sobre la instantánea en RAM: no lee el JSON del disco ni llama a OpenAI, por lo
que no consume tokens del modelo. Muestra cantidades, coincidencias del banco
frente al total de objetos y hasta 30 resultados, además del inventario filtrado.
Admite hasta 100 caracteres; una instantánea no disponible no muestra datos viejos.
La velocidad depende del equipo; el debounce y el transporte HTTP añaden latencia.

El selector del encabezado del chat obtiene una vez el catálogo de tu cuenta
con `GET /api/models`, que queda en caché durante la sesión del servidor.
`POST /api/model` valida la selección y guarda el modelo en `.auth/settings.json`
para los siguientes turnos y reinicios, conservando la conversación. Está bloqueado
durante una respuesta y protegido por CSRF. Si falla la persistencia, se conserva
el modelo anterior. Si no se puede cargar el catálogo, el selector permanece oculto
y el chat sigue disponible con el modelo actual. Recarga la página para reintentar.

Durante el envío de un mensaje, el HUD consulta el estado cada **600 ms**;
el temporizador rápido se elimina tanto al terminar como si hay un error.
Fuera del turno se mantiene la actualización habitual cada tres segundos.

### Explorador de misiones, diarios y logros en RAM

En **Equipo & Progreso → Misiones & Logros** puedes buscar por nombre de misión,
región o tarea de diario, jefe o tier de combate. Los selectores permiten elegir
`all`, `quests`, `diaries` o `combat_achievements` y filtrar por `all`,
`in_progress`, `incomplete` o `completed`. La escritura espera 180 ms; cambiar un
selector consulta inmediatamente. Sin texto ni filtros activos no se envía consulta.
Las respuestas atrasadas se descartan para conservar el último filtro elegido.

`GET /api/progress?q=...&category=...&status=...` consulta exclusivamente el
monitor en RAM, sin leer disco, llamar al modelo ni modificar el historial.
Admite hasta 100 caracteres tras quitar espacios; filtros inválidos devuelven 400.
Muestra hasta 40 misiones, 30 tareas por diario y 25 tareas de combate, indicando
conteos y límites. El resumen de diarios muestra tiers completados frente a los
tiers booleanos exportados y filas por región. Una instantánea no disponible
limpia el resumen y las consultas nuevas no presentan datos antiguos como actuales.

Se conservan las reglas del monitor: los detalles de diarios requieren texto que
coincida con una región o tarea, y las tareas de combate requieren buscar por
nombre, jefe, ID o tier. Elegir solo la categoría de combate no descarga su catálogo.
El estado `in_progress` corresponde a misiones; diarios y tareas de combate usan
completado/pendiente. Los tiers de cada diario muestran su contexto completo,
aunque el filtro limite las tareas. Las consultas no refrescan resultados anteriores
automáticamente: cambia el filtro para consultar de nuevo la instantánea en RAM.

### Interfaz retro moderna y filtros rápidos (0.5.0)

El tema Obsidian Runic Slate & Amber Gold combina pizarra oscura con oro, cian,
verde y violeta. Pixelify Sans y Chakra Petch dan el estilo retro a títulos y HUD;
Plus Jakarta Sans mantiene legibles el chat y las memorias. Las fuentes se cargan
desde Google Fonts; sin conexión se usan Segoe UI, Consolas y fuentes del sistema.
Esto añade solicitudes de fuentes a Google, independientes de las herramientas
del agente. No se envían el JSON del personaje ni las memorias para cargar fuentes.

Hay 39 sprites SVG originales de inspiración RPG, integrados en CSS mediante
`data:`: las 24 habilidades, equipo y recursos del HUD. No son archivos oficiales
descargados de Jagex. Las habilidades usan `data-skill` y los niveles de 99 o más
se resaltan con `.skill-max`. Diarios y tiers de combate ocupan dos columnas;
la interfaz se adapta a pantallas estrechas y respeta movimiento reducido.

**Misiones & Logros** aparece justo después del banco y antes del equipo. Los
botones **En curso**, **Misiones pendientes**, **Misiones completadas** y
**Diarios pendientes** aplican categoría/estado inmediatamente y conservan el
texto de búsqueda. Las misiones mantienen sus estados exportados, con color por
estado; se omiten encabezados de categorías vacías cuando hay otros resultados.

Cada filtro sigue intentando `/api/progress`. Si falla y existe una instantánea
válida de `/api/status` recibida anteriormente, el navegador filtra esa copia
en memoria y muestra un aviso de **respaldo parcial** con la edad del reporte.
La copia dura solo hasta recargar la página; no usa almacenamiento persistente.
Contiene como máximo las primeras 40 misiones del reporte y resúmenes de diarios
y combate, que pueden carecer de tareas. Un resultado vacío del respaldo no prueba
que el personaje no tenga coincidencias; vuelve a consultar con el servidor
disponible para obtener el filtro completo. Sin copia válida se conserva el error
local habitual. Una nueva instantánea inválida desactiva el respaldo anterior.

La CSP permite únicamente Google Fonts para estilos/fuentes y `data:` para sprites,
con `script-src 'self'`, `connect-src 'self'` y sin `unsafe-inline`. Los iconos usan
spans/pseudoelementos; los nombres siguen siendo texto seguro y no HTML.

### RuneScribe (0.5.1)

La interfaz se identifica como **RuneScribe · OSRS HUD & Wiki**. Usa etiquetas
funcionales para consultas, notas, objetivos y estado, con el modelo activo
indicado como `Modelo: <slug>`. La instalación, el repositorio y los comandos
`osrs-companion` / `osrs-companion-ui` conservan sus nombres actuales.
Esta revisión cambia textos y presentación; no modifica autenticación, APIs,
herramientas, persistencia ni el formato de Character Snapshot.

### Timers, dailies, notas y consultas directas (0.6.0)

**Habilidades & Runs** muestra las etapas exportadas (`stage/stages`) y actualiza
cada segundo la cuenta regresiva si `readyAt` es una fecha de texto válida.
Cuando vence el reloj, la tarjeta pasa a verde y dice «Listo para recoger» aunque
el reporte aún indique `GROWING`; `DEAD` conserva su estado y no tiene contador.
Sin fecha válida se muestra únicamente el estado y las etapas disponibles.
El contador es una estimación basada en el reporte y el reloj del equipo; no
consulta el juego ni deduce una hora a partir de las etapas. El panel **Dailies**
incluye solo registros con `unlocked: true`, distingue pendiente/reclamado y
muestra `claimedCount / max` cuando existen. No calcula reinicios por calendario:
depende de la siguiente exportación de Character Snapshot.

En **Memorias**, crea notas con tema de hasta 200 caracteres y contenido de hasta
8000. `POST /api/memories` guarda en SQLite, rechaza texto vacío/nulo y evita
duplicados exactos. Exige CSRF y devuelve 409 si hay un turno de chat en curso.
El filtro usa `GET /api/memories?q=...`, hasta 300 caracteres, búsqueda FTS5 por
tokens (AND y alternativa OR), hasta ocho coincidencias. Sin filtro muestra las
últimas 30 notas. La escritura espera 180 ms para buscar y descarta respuestas
atrasadas. Los borradores se conservan si falla el guardado. Guardar, buscar y
eliminar desde estos controles no invoca al modelo ni modifica el historial.
Las notas siguen disponibles para que las herramientas del agente las recuerden.

**Equipo & Progreso → Oráculo GE & Wiki** permite consultar directamente
`GET /api/ge?q=...` y `GET /api/wiki?q=...` con texto de 1 a 100 caracteres.
Estas consultas usan las APIs públicas de OSRS Wiki mediante el cliente existente,
sin enviar un turno al modelo. Los precios incluyen compra/venta instantánea
observada, antigüedad, límite de 4 h y High Alch cuando están disponibles; un dato
ausente aparece como «—». No son ofertas garantizadas. La Wiki muestra extracto
y enlaces HTTPS al dominio exacto de OSRS Wiki. Las consultas requieren conexión;
un error externo devuelve 502 sin revelar detalles internos. El navegador solo
consulta al servidor loopback y mantiene `connect-src 'self'`.

### Panel animado de conversaciones, borrador limpio, fijado y búsqueda (0.17.0)

`memory_db.py` añade migración idempotente de `pinned` en `chat_threads`, vista previa `last_message` (una línea, máx. 90 caracteres), títulos locales automáticos `derive_thread_title` (limpiando saludos y prefijos en `es`/`en`/`pt-BR` con recorte por palabra `<= 48` caracteres), búsqueda parametrizada `GET /api/conversations?q=...` (`LIKE ? ESCAPE '\'` en títulos y mensajes), renombrado (`POST /api/conversations/rename`), fijado (`POST /api/conversations/pin`) y modo borrador sin filas vacías (`POST /api/conversations/draft`), con CSRF, bloqueo `409`, compatibilidad de `pinned` en copias `schema_version: 1` y cero llamadas al modelo.

En el frontend, `ConversationPanel.tsx` y `ChatView.tsx` reemplazan el selector simple por un panel animado `.thread-panel` (CSP estricta, cero `style=` y cero `<img>`) con búsqueda instantánea `#thread-search`, grupos **Fijadas** y **Recientes**, vista previa, conteo de mensajes, tiempo relativo, renombrado inline y confirmación en 2 pasos al eliminar. Versión `0.17.0` alineada en `pyproject.toml` y `frontend/package.json`.

### Iconos de objetos OSRS y emblema nativo de aplicación (0.16.0)

`item_icons.py` (`ItemIconCache`) descarga iconos PNG de objetos OSRS de forma aislada (`trust_env=False`, sin credenciales, `allow_redirects=False`), valida enteros estrictos `1..99999`, firma PNG y tope de 64 KiB, y mantiene una LRU en RAM (512 entradas), caché negativa (300 s) y caché atómica en `.auth/icon-cache/` (máximo 1.000 archivos). `web_app.py` los sirve en `GET /api/item-icon/<id>` conservando `img-src 'self' data:`, `nosniff` y cero llamadas al modelo, además de publicar `ui/runescribe.ico` y `ui/runescribe.svg` en `/favicon.ico` y `/icon.svg` (enlazados en `frontend/index.html`) y configurar `SetCurrentProcessExplicitAppUserModelID('RuneScribe.OSRSCompanion')` junto con `webview.start(..., icon=...)` en Windows.

En el frontend, `ItemIcon` (`frontend/src/components/ui/item-icon.tsx`, cero `style=` en línea y respaldo ante `onError`) muestra los iconos de objetos en Banco, Inventario, Equipo (con respaldo `GameIcon`), Ofertas GE, Oráculo GE, High Alch y Seguimiento GE (separando `item_id` de OSRS del `id` de fila SQLite en `market.py`, `osrs.ts` y `MarketPanel.tsx`). La versión `0.16.0` queda alineada en `pyproject.toml` y `frontend/package.json`.

### Pulido visual OSRS, orden 3×8 de habilidades y terminología en inglés (0.15.0)

`section.tsx`, `dropdown-menu.tsx`, `button.tsx` y `globals.css` unifican transiciones suaves de *hover* (`180 ms`), animaciones de apertura/cierre para secciones colapsables (`Section` con `forceMount` y `.collapsible-inner` mediante `grid-template-rows`, más `<details>` nativos con rotación de chevrón), un menú desplegable oscuro sin borde blanco con encabezados dorados y anillos de foco limitados a `:focus-visible` (sin contornos azules al hacer clic), respetando `prefers-reduced-motion: reduce`.

En **Habilidades & Runs**, `SkillsGrid.tsx` ordena las habilidades en el orden exacto **3×8** de OSRS con 23 emblemas rediseñados en `sprites.css` (conservando los 39 sprites SVG `24×24` distintos con `stroke="#090d16"` y cero `<img>`), mientras `RunsTracker.tsx` e `i18n.ts` separan **Árboles frutales** (`Fruit trees` / `Árvores frutíferas`) de `Tree patches` regulares y `Otros cultivos`. En `inference.py`, `SYSTEM` exige conservar siempre en inglés original los nombres propios de OSRS sin alterar el protocolo SIWC, y la versión `0.15.0` queda alineada en `pyproject.toml` y `frontend/package.json`.

### Persistencia de ventana nativa y copias de seguridad JSON (0.14.0)

`main.py` y `web_app.py` guardan de forma atómica `window_always_on_top` y `window_mode` (`compact`/`wide`) en `.auth/settings.json` (ignorando valores corruptos). Al abrir la ventana `pywebview` en `serve()`, se restauran el tamaño y el estado de fijado; `POST /api/window` sigue disponible durante el chat y revierte al estado previo ante `OSError`.

En **Memorias**, `BackupPanel.tsx` (`<details>` nativo, cero `style=`, cero `<img>`) permite exportar (`GET /api/backup/export`) e importar (`POST /api/backup/import`, límite de 512 KiB con drenaje acotado en `413`, CSRF y bloqueo `409`) una copia JSON `schema_version: 1` con notas, conversaciones, metas y `ge_watchlist`, validada antes de escribir mediante transacción atómica en `memory_db.py`, omitiendo duplicados y respetando los límites de 50 metas y 20 objetos GE. Nunca se exportan credenciales, tokens ni rutas locales. Versión `0.14.0` alineada en `pyproject.toml` y `frontend/package.json`.

### Seguimiento GE, calculadora de High Alch y progreso de sesión (0.13.0)

En **Equipo & Progreso**, `MarketPanel.tsx` agrupa dos utilidades locales sin llamadas al modelo: **Seguimiento GE** (`ge_watchlist` en `memories.sqlite3`, hasta **20 objetos** con índices únicos insensibles a mayúsculas y objetivos opcionales `target_buy`/`target_sell`, más botón de 1 clic desde `DirectOracle.tsx`) y la **Calculadora de High Alch** (`GET /api/alch?q=...&nature=...`). `market.py` calcula el impuesto del 2 % del GE (exento `< 50 GP`, tope `5.000.000 GP`), margen neto, alertas de compra/venta y beneficio por lanzamiento, ROI %, límite de 4 h y GP/h a **1.200 lanzamientos/h** usando el precio observado de Nature rune o un valor manual (`1..10000`). `GET /api/watchlist` no consulta la red salvo con `?refresh=1`.

En **Habilidades & Runs**, `SessionProgressCard.tsx` y `session_tracker.py` miden en RAM (sin lecturas de disco) tiempo transcurrido, XP ganada, XP/h, niveles, delta neto de GP (monedas + platinum tokens), Quest Points, deltas por habilidad y bajas de jefes (hasta 12) desde `StateMonitor.snapshot()`, reiniciándose automáticamente al cambiar `state_file` o manualmente mediante `POST /api/session/reset` (incluso durante el chat). Toda la interfaz mantiene `<details>` nativos, cero `style=` en línea, cero `<img>`, CSP estricta y versión `0.13.0` alineada en `pyproject.toml` y `frontend/package.json`.

### Planificador de metas en RAM y code-splitting de Vite (0.12.0)

En **Equipo & Progreso**, `GoalsPlanner.tsx` permite fijar cualquiera de las **8 metas predefinidas** de OSRS o crear metas personalizadas para las **23 habilidades** (`2..99`) guardadas en la tabla `goals` de `memories.sqlite3` (hasta **50 metas**, con índices únicos parciales y control de duplicados). `goals.py` evalúa cada meta en RAM usando `StateMonitor.snapshot()` —incluyendo >40 misiones, alias (`Desert Treasure` / `Monkey Madness`), diarios y snapshots no disponibles— sin lecturas de disco ni llamadas al modelo. La interfaz usa `<progress>` y `<details>` nativos (cero `style=` en línea y cero `<img>`), ofrece `GET /api/goals`, `POST /api/goals` y `POST`/`DELETE /api/goals/delete` con CSRF, validación `400` y bloqueo `409`, e incluye un botón de 1 clic (**Pedir ruta**) para consultar al chat con los requisitos pendientes.

`frontend/vite.config.ts` configura `rolldownOptions.output.codeSplitting.groups` (`react-vendor`, `markdown-vendor`, `ui-vendor`) generando 5 chunks JS en `frontend/dist/assets/*.js`, todos por debajo de **500 kB** sin avisos de Vite, manteniendo prerenderizado síncrono, CSP estricta y bundles JS sin token CSRF, con la versión `0.12.0` alineada en `pyproject.toml` y `frontend/package.json`.

### Alertas en vivo de Farming/Birdhouses y selector multi-personaje (0.11.0)

**Farming & Birdhouses** muestra una insignia verde (`.ready-pill`) cuando hay cultivos o birdhouses listos y añade el botón opcional `#run-alerts-toggle`, cuya preferencia se guarda en `localStorage` bajo `runescribe.run_alerts` (desactivado por defecto). Al activarse, cada nuevo elemento listo dispara una única vez por archivo un aviso sonoro sintetizado con la Web Audio API (`frontend/src/lib/alerts.ts`, sin recursos externos ni cambios en la CSP), un banner descartable `.run-alert-banner` y, si el navegador ya concedió permiso, una notificación mediante `Notification`. Todo ocurre localmente sin llamadas al modelo.

El menú superior (`TopAppBar.tsx`) permite cambiar de personaje en caliente sin reiniciar la aplicación mediante `GET /api/state-files` (que combina el snapshot activo, hasta 10 rutas en `recent_state_files` de `.auth/settings.json` y hasta 20 vecinos `.json` validados en la carpeta activa, omitiendo archivos de configuración) y `POST /api/state-files/select` (protegido por CSRF y bloqueo `409` durante el chat). `is_character_snapshot_file` y `StateMonitor.switch_path` validan el JSON (`.json` regular de hasta 1 MiB, `utf-8-sig`, claves de Character Snapshot y `allow_nan=False`), reorientan `watchdog` si cambia la carpeta y revierten al archivo anterior ante fallos de carga o persistencia, refrescando de inmediato `GET /api/status` en el HUD.

### Sprites 24×24, streaming SSE en vivo e internacionalización (0.10.0)

`frontend/src/styles/sprites.css` refina los **39 sprites SVG originales** (`data:image/svg+xml`, `viewBox="0 0 24 24"`, contornos oscuros `#090d16` sobre 45 selectores `.icon-*` con alias) y retira `image-rendering: pixelated` en `globals.css`, manteniendo cero etiquetas `<img>` y la política CSP intacta.

`POST /api/chat/stream` transmite tokens en vivo desde `response.output_text.delta` en `inference.py` mediante SSE (`text/event-stream; charset=utf-8` con eventos `delta`, `tool`, `done` persistido con `tools_used`/`metrics`/`thread_id`/`threads` y `error` sanitizado). Valida origen, CSRF, payload y bloqueo no bloqueante `409` antes de enviar cabeceras SSE, limpia `active_tools` y libera el lock en `finally`. Si el servidor responde `404` o `405`, el frontend cambia automáticamente a `POST /api/chat`.

La interfaz React y las respuestas del modelo admiten **es**, **en** y **pt-BR** desde `#language-select` (`frontend/src/lib/i18n.ts`), `POST /api/language` (con CSRF y bloqueo `409`), persistencia atómica en `.auth/settings.json`, lectura en `GET /api/status` y `LANGUAGE_DIRECTIVES` en `inference.py`, conservando español por defecto y el protocolo SIWC.

### Conversaciones persistentes, edición de notas y métricas (0.9.0)

La interfaz web guarda múltiples conversaciones en `memories.sqlite3` mediante
`chat_threads` y `chat_messages` (`PRAGMA foreign_keys = ON` y borrado en cascada
`ON DELETE CASCADE`). Al iniciar, el servidor restaura la conversación más reciente
y carga hasta **12 mensajes** en el contexto enviado al modelo, reteniendo hasta
**60 mensajes** por hilo. Desde la barra superior del chat puedes cambiar de hilo,
crear uno nuevo (`Nueva`, con título automático a partir del primer mensaje) o
eliminarlo (`Eliminar`); `/limpiar` vacía los mensajes del hilo activo.

En **Memorias**, cada nota incorpora edición directa *inline* (`Editar`,
`Guardar cambios`, `Cancelar`) a través de `POST /api/memories/update`, con
detección de duplicados y actualización del índice FTS5. Durante un turno de chat
en curso, las mutaciones de notas y conversaciones devuelven `409`.

Cada respuesta del asistente incluye métricas discretas dentro del desplegable
cerrado por defecto en `MessageBubble.tsx`: duración (`ms` o `s`), número de
rondas y conteo de tokens (`Entrada`, `Salida`, `Total`) capturados desde
`response.completed` cuando están disponibles, manteniendo intacto el protocolo
SIWC.

### Pulido UX, legibilidad y secciones colapsables (0.8.1)

La interfaz React sustituye `Pixelify Sans` por **Chakra Petch** en encabezados,
niveles y controles del HUD, manteniendo **Plus Jakarta Sans** en el cuerpo y el
chat sin modificar la política CSP. Los textos visibles omiten referencias a
implementación interna (`RAM`, `FTS5`, `SQLite` o nombres crudos de funciones):
durante un turno el indicador muestra un estado general y cada respuesta agrupa
las herramientas ejecutadas dentro de un desplegable cerrado por defecto
(`Consultas realizadas (N)`) con etiquetas legibles en español, sprites y aviso
`· sin datos` cuando corresponde.

Las cinco secciones principales (**Habilidades**, **Farming & Birdhouses**,
**Misiones & Logros**, **Oráculo GE & Wiki** y **Notas y objetivos**) son
colapsables, se abren por defecto y conservan sus nodos montados (`forceMount`)
para mantener intactos los IDs semánticos prerenderizados. **Farming & Birdhouses**
separa los parches activos en **Herb patches**, **Tree patches** y **Otros cultivos**
(cuando existen), además del bloque propio para **Birdhouses**. Botones, tarjetas,
filas y chevrones incorporan transiciones suaves y respuesta *hover*, desactivadas
automáticamente con `prefers-reduced-motion: reduce`.

### Ventana nativa y controles en vivo (0.8.0)

En Windows, `osrs-companion` abre una ventana propia con **pywebview y Microsoft
Edge WebView2**. Instala el runtime WebView2 de Microsoft si no está disponible.
La ventana comienza en **440×860**, se puede redimensionar y tiene un mínimo de
360×580. **Pin** la mantiene siempre visible junto a RuneLite; el menú permite
alternar entre **Vista Sidekick móvil (440px)** y **Vista Escritorio (1180px)**,
ambas con una altura de 860. Los controles funcionan incluso durante el chat y
no invocan al modelo. Pin y la vista se guardan en `.auth/settings.json` (`window_always_on_top` y `window_mode`); las
dimensiones informadas corresponden a la vista elegida, no al ajuste manual.

`osrs-companion --browser` fuerza el navegador externo. Si pywebview o WebView2
no pueden iniciarse, se abre el navegador automáticamente y los controles de
ventana quedan deshabilitados. Al cerrar la ventana nativa se apaga el servidor
HTTP y se libera el puerto. En modo navegador, detén el servidor con Ctrl+C.
Esta entrega abre una ventana nativa desde Python; no incluye un `.exe` autónomo.

`GET /api/window` devuelve `window` con `native`, `always_on_top`, `mode`, `width`
y `height`; también aparece en `/api/status`. `POST /api/window` acepta, por
ejemplo, `{"always_on_top": true}` o `{"mode": "wide"}`, con las mismas defensas
loopback, Host, Origin, Sec-Fetch-Site y CSRF. Usa un lock independiente del chat.

### Interfaz modular React y modo Sidekick (0.7.0)

La interfaz principal vive en `frontend/src/`: React 19, TypeScript estricto,
Vite, Tailwind v4 y componentes shadcn/ui generados con su CLI oficial, basados
en Radix UI y Vaul. Conserva los 39 sprites SVG en `styles/sprites.css` y separa
API, tipos, hooks, layout, chat, personaje, progreso, oráculo y notas.

Con una ventana de menos de 1024 px aparecen cinco accesos inferiores: **Chat**,
**Personaje**, **Progreso**, **Oráculo** y **Notas**. En escritorio se mantienen
las tres pestañas del panel izquierdo y el chat a la derecha. El banco se abre
como drawer modal; equipo, ofertas, Slayer, diarios y tiers se pueden plegar.
El menú superior permite abrir banco, oráculo y notas y consultar el archivo
conectado. El selector de modelo y limpiar chat siguen usando la API existente.
No es una aplicación móvil remota: el servidor sigue limitado al equipo local.

`npm run build` comprueba TypeScript, compila en `frontend/dist/` y prerenderiza
el HTML inicial con React. El navegador hidrata ese HTML y mantiene el estado
de los formularios al navegar. Vaul se activa después de la hidratación.
El chat usa Markdown seguro sin HTML crudo ni imágenes; las consultas cancelan
solicitudes anteriores y el estado se consulta cada 3 s o 600 ms durante un turno.
El respaldo del navegador sigue siendo parcial: no representa todo el catálogo.

Python sirve `/assets/*.js`, `.css` y `.svg` solo tras resolver la ruta y verificar
que permanece dentro de `frontend/dist/`. Mantiene MIME seguro, CSP, CSRF, origen
y `no-store`. `/app.js`, `/app.css` y `ui/` conservan la compatibilidad con la
interfaz anterior y sus 34 pruebas DOM. Si no existe un build completo, se muestra
esa interfaz de respaldo. Una wheel creada después del build incluye los assets
compilados: para usarla no hace falta Node. Desde un clon, compila antes de instalar.

Para desarrollar sin relajar CSP ni abrir otro servidor de API:

```powershell
Push-Location frontend
npm ci
npm run build
npm test
# Opcional: recompilar y prerenderizar al guardar archivos
npm run dev
Pop-Location
```

`npm run dev` observa los archivos y reconstruye; se sigue abriendo la dirección
loopback del servidor Python. No utiliza un servidor Vite HMR ni cambia sus reglas
de origen. Después de cada compilación, recarga la página.

La configuración local `.mcp.json` (ignorada por Git) contiene la plantilla:

```json
{"mcpServers":{"shadcn":{"command":"npx","args":["shadcn@latest","mcp"]}}}
```

Actívala en un cliente que acepte esta configuración; no es un servicio requerido
por RuneScribe. En esta implementación se usó la CLI, ya que no había una conexión
MCP disponible. Los alias están en `components.json` y `tsconfig.json`.
Referencias: [MCP oficial](https://ui.shadcn.com/docs/mcp),
[shadcn con Vite](https://ui.shadcn.com/docs/installation/vite).

## 🗂 Estructura

```text
osrs-gpt-companion/
├── auth.py              # OAuth, PKCE, identidad, DPAPI y renovación
├── web_app.py           # Loopback API + CSRF
├── launcher.py          # Windows PATH
├── pyproject.toml       # Console entry points
├── frontend/            # React + TypeScript + Vite + shadcn/ui
│   ├── src/             # API, types, components, features, styles
│   ├── package-lock.json
│   └── dist/            # Production bundle (generated)
├── ui/                  # Legacy compatibility HTML / CSS / JS
├── test_frontend.py     # Optional JS rendering tests
├── tests/ui.test.cjs     # Synthetic DOM, no browser
├── test_web_app.py      # Local API tests
├── test_app_shell.py    # Freshness + launchers
├── main.py              # Consola y ciclo de vida del monitor
├── inference.py         # Responses API, SSE y ciclo de herramientas
├── state_monitor.py     # Caché del JSON y eventos del sistema de archivos
├── memory_db.py         # Memoria persistente SQLite FTS5
├── goals.py             # Evaluación de metas en RAM (8 presets y 23 habilidades)
├── market.py            # Impuesto GE (2 %), High Alch y evaluación de watchlist
├── session_tracker.py   # Seguimiento de sesión en RAM (XP/h, GP, QP y KC)
├── tools.py             # Esquemas y ejecución de las siete herramientas
├── wiki_client.py       # Precios, búsqueda y caché del catálogo
├── osrs_reader.py       # Lector anterior conservado por compatibilidad
├── test_agent.py        # Pruebas del agente y del monitor
├── test_queries.py      # Filtros, límites, rutas y búsqueda FTS5
├── test_goals.py        # Pruebas del planificador de metas
├── test_market_session.py # Pruebas de watchlist GE, High Alch y sesión en RAM
├── test_backup_window.py # Pruebas de persistencia de ventana y copias JSON
├── test_wiki_client.py  # APIs simuladas, caché y User-Agent
├── test_companion.py    # Pruebas de autenticación y compatibilidad
├── examples/
│   └── player.example.json
├── requirements.txt
├── README.md            # Español
├── README.en.md         # Inglés
├── README.pt-BR.md      # Portugués de Brasil
└── CHANGELOG.md
```

## 🔐 Datos locales

| Ubicación | Contenido |
| --- | --- |
| `.auth/host.json` | Identificador persistente de la instalación. |
| `.auth/profile.dpapi` | Credenciales cifradas para el usuario actual de Windows. |
| `.auth/settings.json` | Último archivo de estado válido, `recent_state_files` (hasta 10 rutas `.json`), modelo, idioma (`es`, `en`, `pt-BR`), `window_always_on_top` y `window_mode`; escritura atómica. |
| `memories.sqlite3` | Metas, preferencias, metas guardadas (hasta 50), `ge_watchlist` (hasta 20 objetos) y conversaciones de la interfaz web (hasta 60 mensajes por hilo); **sin cifrado**. |
| Caché del catálogo | Mapping de objetos de OSRS Wiki en RAM; caduca a las seis horas. |
| `<nombre_del_personaje>.json` | Datos exportados por Character Snapshot en la carpeta que seleccionaste. |

Git excluye credenciales, bases de datos locales, archivos de personajes,
entornos de Python y copias de seguridad. Los ejemplos publicados son ficticios.
En el modo `--cli`, el historial conserva los últimos seis intercambios únicamente
en memoria; en la interfaz web, los hilos persisten en `memories.sqlite3` (hasta
60 mensajes por hilo, enviando los últimos 12 al modelo). La memoria persistente
guarda lo que se solicita a la herramienta o se anota manualmente, no una
transcripción automática de toda la conversación.

`store: false` es un parámetro de la API; no implica que la inferencia ocurra
sin conexión ni que los resultados de herramientas permanezcan únicamente en tu PC.

## 🧪 Pruebas

```powershell
.\.venv\Scripts\python.exe -m unittest -v
```

Las pruebas utilizan archivos temporales, tokens ficticios y respuestas simuladas;
no necesitan una sesión de ChatGPT ni consumen el plan. Verifican el monitor,
SQLite FTS5 por tokens, filtros y límites de resultados, autenticación, argumentos
de herramientas y SSE. Las APIs externas se simulan para comprobar `User-Agent`,
caché, timestamps, extractos y manejo de errores sin acceder a la red.
Las pruebas de DPAPI requieren acceso al perfil de cifrado del usuario de Windows.

El cliente admite conexiones que omiten `Content-Type` si el cuerpo contiene
eventos SSE válidos. Rechaza eventos malformados y respuestas sin confirmación
de finalización; las llamadas de herramientas incompletas no se ejecutan.

Node es necesario para compilar el frontend desde fuentes. `npm test` en
`frontend/` ejecuta 32 pruebas React con Vitest y DOM simulado. Se conservan
las 34 pruebas DOM anteriores en `tests/ui.test.cjs`, invocadas también por la
suite Python cuando Node está disponible. La suite Python tiene 142 pruebas;
la verificación del bundle requiere ejecutar primero `npm run build`.

## 📌 Alcance actual

- Interfaz local OSRS y consola para Windows; un perfil ChatGPT por instalación.
- El archivo debe ser un objeto JSON de hasta **1 MiB**.
- Las herramientas exponen resultados filtrados; `snapshot()` se conserva para comprobaciones locales y no se expone al modelo. Los resultados necesarios sí se reenvían dentro del turno con `store: false`.
- Los cambios de preferencias se guardan como nuevos registros fechados.
- Si una consulta falla, las memorias ya guardadas se conservan y no se reintenta automáticamente.
- Las descripciones indican al modelo cuándo consultar el estado; no constituyen una garantía de que lo haga en toda respuesta.
- Las herramientas de consulta externa se limitan a OSRS Wiki y su API de precios; no hay navegación web general ni control del juego.
- Si una API falla, el agente recibe un error explícito y debe reconocer que no pudo verificar el dato.

## 🗺 Próximos pasos

- [x] Consultas granulares de habilidades, objetos y misiones para reducir contexto.
- [x] Integración de consulta con OSRS Wiki y precios del Grand Exchange.
- [x] Selección del archivo de personaje por CLI y persistencia de ruta y modelo.
- [x] Listado y eliminación local de memorias por ID.
- [x] Edición directa de memorias existentes.
- [x] Nombre de herramientas ejecutadas, callback para UI y consulta local del estado.
- [x] Métricas detalladas de consumo por consulta.

Las tareas marcadas están implementadas; las pendientes son planes de evolución.

## 🤝 Desarrollo y documentación

Las mejoras de comportamiento deben incluir pruebas relevantes y actualizar
las tres versiones del README y el [historial de cambios](CHANGELOG.md).
La versión en español es la referencia. Cada traducción describe lo que funciona
en la versión actual; las propuestas permanecen en la hoja de ruta.

Al reportar un problema, incluye el comando, el mensaje de error y la versión
de Python. Comparte únicamente ejemplos ficticios o datos que quieras hacer públicos.

## 📚 Referencias

- [Sign in with ChatGPT: registro e inicio de sesión](https://developers.openai.com/siwc/token-sharing-open-source/sign-in)
- [SIWC: modelos e inferencia](https://developers.openai.com/siwc/token-sharing-open-source/models-and-inference)
- [SIWC: restricciones actuales](https://developers.openai.com/siwc/token-sharing-open-source/preview-limitations)
- [Responses API: function calling](https://developers.openai.com/api/docs/guides/function-calling)
- [watchdog](https://python-watchdog.readthedocs.io/en/stable/quickstart.html)
- [SQLite FTS5](https://www.sqlite.org/fts5.html)
- [OSRS Wiki: Real-time Prices](https://oldschool.runescape.wiki/w/RuneScape:Real-time_Prices)

---

Proyecto independiente, sin afiliación oficial con Jagex u OpenAI.
