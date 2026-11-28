# Mantenimiento del proyecto

- Mantén README.md actualizado cuando cambien la instalación, configuración,
  comandos, herramientas o capacidades disponibles.
- Registra cambios relevantes en CHANGELOG.md. Distingue funcionalidad actual
  de propuestas pendientes; no describas la hoja de ruta como implementada.
- Nunca añadas credenciales, archivos reales de personajes, memorias SQLite,
  entornos virtuales, `node_modules/`, `.mcp.json`, `PROMPT.md` ni copias de
  seguridad al repositorio.
- Usa datos ficticios en ejemplos y pruebas.
- Ejecuta las pruebas relevantes antes de publicar cambios en Windows:
  `.\.venv\Scripts\python.exe -m unittest -v` (DPAPI requiere el perfil del
  usuario) y, si cambia `frontend/`, `npm --prefix frontend test` y
  `npm --prefix frontend run build`.
- Mantén el protocolo SIWC: Responses API, store=false, stream=true, funciones
  en namespaces y resultados mediante function_call_output/call_id.
- Las acciones con efectos locales se ejecutan solo tras completar la respuesta
  del modelo y validar el nombre de herramienta y sus argumentos.
- Filtra siempre el estado del personaje en memoria RAM (`StateMonitor`); nunca
  envíes el JSON completo de Character Snapshot al modelo ni recites marcas de
  tiempo crudas (`lastUpdated`/`sectionUpdated`) en el texto del chat salvo
  petición explícita o estado no disponible.
- Mantén la arquitectura modular del frontend en `frontend/` (React 19,
  TypeScript, Vite, Tailwind v4, `shadcn/ui`, Radix UI/Vaul) servida desde
  `frontend/dist/` con ventana nativa `pywebview` y CSP estricta sin
  `unsafe-inline` ni `innerHTML` inseguro. No vuelvas a código monolítico.
- Identidad y copywriting sobrios (**RuneScribe**): usa terminología directa y
  funcional de OSRS. Nunca introduzcas eslóganes promocionales ni clichés de
  "branding de IA" (ej. «Tu compañero de aventuras», «Nuevas posibilidades»).

- La documentación principal está en español (`README.md`). Mantén sincronizados
  `README.en.md` y `README.pt-BR.md` cuando cambien comportamientos o ejemplos.
  Conserva los nombres reales de comandos, opciones, archivos y herramientas
  en todas las traducciones; no traduzcas identificadores ejecutables.
