# AGENTS.md — Guía del repositorio de Aldea IA

> Documento de referencia para agentes y colaboradores. Describe lo que **está
> implementado hoy** en el código, no lo que se planea construir. Si algo de
> aquí no coincide con el código, el código es la fuente de verdad.

---

## 1. Resumen del proyecto

**Aldea IA** es un simulador autónomo de civilización en 2D pixel-art 16-bit.
Diez fundadores (5 mujeres y 5 hombres) parten en un territorio sin viviendas y
deben recolectar recursos, construir, aprender oficios, formar familias y hacer
evolucionar una sociedad a través de cinco eras.

- **El jugador** ocupa el rol de *Intervención Divina* con tres modos:
  `observer`, `intervention` y `advanced`.
- **La IA es opcional e intercambiable**: Qwen 2.5:3B local vía Ollama, otro
  modelo local compatible con OpenAI, proveedores en la nube (Gemini, OpenAI,
  Anthropic Claude o un endpoint HTTPS compatible) o el motor determinístico sin
  IA. La simulación nunca depende de un modelo conectado.
- **Stack**: React 19 + TypeScript, Vite 8, Tailwind CSS v4, HTML5 Canvas 2D,
  Web Audio API, Node.js (ESM) + Express 4, `tsx` para ejecutar TS en el
  servidor, esbuild + JSZip para el empaquetado portable.
- **Creado por Aguzh.** Textos de la interfaz y del código en español.

## 2. Comandos

Definidos en [package.json](package.json):

| Comando            | Qué hace                                                              |
| ------------------ | --------------------------------------------------------------------- |
| `npm run dev`      | Levanta `server.ts` con Vite en middleware (http://localhost:3000).   |
| `npm run build`    | `vite build` + genera el HTML portable (`scripts/build-portable.mjs`).|
| `npm start`        | Ejecuta `node server.ts` en modo producción.                          |
| `npm run preview`  | Previsualiza el build de Vite.                                        |
| `npm run lint`     | `tsc --noEmit` (verificación de tipos; no hay ESLint).                |
| `npm run clean`    | Elimina `dist` y `server.js`.                                         |

- Pruebas: `node:test` (archivos `*.test.ts` colocados junto al código).
- Variables de entorno (nube) documentadas en `.env.example`:
  `GEMINI_API_KEY`, `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `CUSTOM_AI_API_KEY`.
  Nunca versionar `.env` ni claves reales.

## 3. Arquitectura y separación estricta

La regla más importante del proyecto: **la lógica de simulación no conoce el
renderizado**. El renderizado lee el estado, pero nunca lo muta.

```
src/
├── types/simulation.ts       # Única fuente de verdad de tipos del dominio
├── simulation/               # Motor de simulación (lógica pura, sin Canvas)
├── render/                   # Renderizado Canvas 2D (solo lectura del estado)
├── audio/soundEngine.ts      # Sonido ambiental sintetizado (Web Audio API)
├── components/               # UI React (paneles, modales, inspector)
├── App.tsx                   # Componente raíz: dueño del estado y del game loop
├── main.tsx                  # Punto de entrada React
└── index.css                 # Estilos globales (Tailwind)
```

### `src/types/simulation.ts`

Define **todos** los tipos del dominio: `SimulationState`, `Agent`, `House`,
`SpecialBuilding`, `FarmPlot`, `RoadTile`, `ResourceNode`, `Animal`,
`QwenAction`, `EconomyReserve`, enums (`JobType`, `TaskType`, `EraId`,
`SpecialBuildingType`, `BiomeType`, …) y los subsistemas opcionales del estado
(`FamilyLineage`, `DiscoveryRecord`, `ExternalCommunity`, `CultureState`,
`CrisisMonitorState`, `GraveyardZone`, …). Cualquier campo nuevo debe declararse
aquí primero.

### `src/simulation/` — lógica pura

- [engine.ts](src/simulation/engine.ts) — orquestador. `createInitialState()`
  (estado inicial con 10 fundadores, recursos por bioma, animales, cementerio),
  `tickSimulation()` (avance del tiempo, día/noche, envejecimiento, tareas,
  fauna, incendios, clima), `spawnResource()`, `spawnSettlers()` y el wrapper
  `renderWorld()` que re-exporta el renderizador (límite de conveniencia).
- [rules.ts](src/simulation/rules.ts) — **el módulo más grande** (~9.500
  líneas). Constantes del mundo (`CANVAS_WIDTH`, geografía, eras, skills,
  enfermedades, leyes) y casi toda la mecánica: tareas/decisiones de aldeanos,
  construcción, economía, reproducción, muerte, incendios, caminos, aplicación
  de acciones de Qwen (`applyQwenActions`), colisiones/obstáculos, etc.
- [economyConfig.ts](src/simulation/economyConfig.ts) — costos de construcción,
  mejora, mantenimiento y reparación de casas, plaza, puente, caminos, granjas y
  edificios especiales; `PRODUCTION_INPUT_COSTS`; umbrales de desgaste.
- [civilizationSystems.ts](src/simulation/civilizationSystems.ts) —
  personalidades/traits, multiplicadores divinos, precios de mercado dinámicos,
  política, hitos y acciones de la Intervención Divina (`divineSpawnVillager`,
  `divineRepairAllStructures`, `divineTriggerEvent`, …).
- [civilizationPipeline.ts](src/simulation/civilizationPipeline.ts) — pipeline
  diario, hooks de nacimiento/muerte de la expansión y métricas de rendimiento.
- [crisesAndSociety.ts](src/simulation/crisesAndSociety.ts) — crisis sistémicas
  (sequía, helada, inundación, plaga, hambruna, epidemia, derrumbe, escasez),
  distritos emergentes e indicadores sociales.
- [cultureAndFamilies.ts](src/simulation/cultureAndFamilies.ts) — linajes
  familiares, figuras históricas, tradiciones, festivales y creencias.
- [diplomacy.ts](src/simulation/diplomacy.ts) — comunidades externas y comercio
  diplomático.
- [discoveries.ts](src/simulation/discoveries.ts) — catálogo de descubrimientos
  emergentes y su difusión.
- [historyAndChronicle.ts](src/simulation/historyAndChronicle.ts) — crónica
  categorizada, biografías y resúmenes por década.
- [aiProviders.ts](src/simulation/aiProviders.ts) — capa unificada de
  proveedores de IA (`queryAIProvider`, `AIProviderConfig`): Ollama, local
  OpenAI-compatible y nube; `parseStructuredAIJson`.
- [eventBus.ts](src/simulation/eventBus.ts) — bus de eventos de simulación
  (`birth`, `death`, `marriage`, `construction`, `discovery`, `crisis_start`,
  …) y extensión de acciones Qwen.

### `src/render/` — solo lectura del estado

- [worldRenderer.ts](src/render/worldRenderer.ts) — **coordinador de capas**.
  `renderWorldScene(ctx, state, camera)` aplica la cámara y llama a los módulos
  de dibujo en el orden Z correcto (ver §4).
- [spriteLoader.ts](src/render/spriteLoader.ts) — carga de sprite sheets,
  recorte con eliminación de fondo, cachés y soporte de sprites embebidos
  (`window.__ALDEA_INLINE_SPRITES__` para el HTML portable).
- [terrainAndWater.ts](src/render/terrainAndWater.ts) — biomas, distritos,
  caminos, río, peces y puente.
- [buildingsAndFarms.ts](src/render/buildingsAndFarms.ts) — plaza, granjas,
  edificios especiales, casas, humo/desgaste y andamiaje de construcción.
- [natureAndProps.ts](src/render/natureAndProps.ts) — bosque, montañas, nodos de
  recursos, fuego, efectos flotantes, clima e iluminación atmosférica.
- [wildlife.ts](src/render/wildlife.ts) — animales/fauna.
- [adultVillagers.ts](src/render/adultVillagers.ts) — aldeanos adultos/ancianos,
  cabezas de ocupantes, ondas de pesca y overlay de resaltado familiar.
- [childVillagers.ts](src/render/childVillagers.ts) — **aislado** exclusivamente
  para niños (`agent.isChild`), ver §4.
- [graveyard.ts](src/render/graveyard.ts) — cementerio y fantasma.
- [university.ts](src/render/university.ts) — campus de la Universidad N5.

### `src/audio/`, `src/components/` y `src/App.tsx`

- [soundEngine.ts](src/audio/soundEngine.ts) — ambiente sintetizado por clima y
  hora (`computeAmbienceProfile`), sonidos (`SoundCue`).
- [App.tsx](src/App.tsx) — componente raíz. Posee `SimulationState` en un `ref`,
  corre el game loop con `requestAnimationFrame`, llama `tickSimulation()` y
  `renderWorld()`, y monta los paneles (`TopBar`, `WorldControlsPanel`,
  `QwenConsole`, `VillagerInspector`, `EventLogPanel`, modales de Ollama,
  estadísticas, guardado/carga, descarga, familias y civilización).
- `hydrateSimulationState()` en `App.tsx` hidrata partidas guardadas con valores
  por defecto seguros.

### Servidor — [server.ts](server.ts)

Express que:
- En dev monta Vite en middleware; en prod sirve `dist/` + `public/assets`.
- **Persistencia** del estado en `data/aldea-state.json` (endpoints
  `GET/POST/DELETE /api/state`) con saneamiento de claves de API.
- **Proxy de IA en la nube**: `POST /api/ai/query`, `/api/ai/test`,
  `/api/ai/status`, `/api/ai/credentials`. `executeCloudAIQuery` implementa
  Gemini (`@google/genai`), OpenAI, Anthropic y endpoint HTTPS custom, con
  validación `validateSafeCloudEndpoint` que bloquea redes privadas/locales.
- **Generación de paquetes**: `/api/download-portable` (HTML único) y
  `/api/download-project` (ZIP con launcher Windows/Linux, README y HTML
  portable). El HTML portable lo produce [scripts/build-portable.mjs](scripts/build-portable.mjs)
  con esbuild e inlining de sprites en base64.

## 4. Convenciones técnicas de gráficos

Estética **pixel-art 16-bit nítida**. Reglas no negociables:

1. **`ctx.imageSmoothingEnabled = false`** en todo contexto de dibujo. Se
   re-afirma en [worldRenderer.ts](src/render/worldRenderer.ts) al inicio de cada
   frame, en `drawSpriteFrame`, en el loader y en cada módulo de dibujo.
2. **Coordenadas enteras** con `Math.round` para evitar el difuminado: la cámara
   usa `Math.round(CANVAS_WIDTH/2 + panX)`, y `drawSpriteFrame` redondea
   `dx/dy/dw/dh`. Los sprites se dibujan a escala entera con dimensiones
   redondeadas.
3. **Orden de capas Z** (en [worldRenderer.ts](src/render/worldRenderer.ts),
   documentado en su docblock):
   1. Terreno (biomas) → distritos → caminos.
   2. Río → peces → puente (los peces nadan **debajo** del puente).
   3. Cementerio → cultivos/plaza/casas/edificios especiales → cabezas de
      ocupantes → bosque/montañas → nodos de recursos.
   4. Fauna/animales.
   5. Aldeanos (adultos, ancianos y niños) **ordenados por `y`** para dar
      profundidad; los ocupantes dentro de edificios se dibujan como cabezas en
      el borde del edificio.
   6. Efectos: fuego → resaltado familiar → fantasma → flotantes → clima →
      iluminación atmosférica.
4. **Respaldo procedural si falta el sprite**: `getCutoutSprite()` devuelve
   `null` mientras carga, si falla la carga o en entornos headless/Node. Cada
   `draw*` debe tener un fallback procedural con `fillRect` (por ejemplo
   [childVillagers.ts](src/render/childVillagers.ts) dibuja un niño completo por
   procedimiento si no hay sprite). El mundo se dibuja *incluso sin ningún
   sprite*.
5. **Aislamiento de `childVillagers.ts`**: su único contrato es `drawChildVillager`
   para `agent.isChild`. Combina tres sheets (`villagers-children-variety.jpg`,
   `villagers-children.png` y `villagers-variety.jpg`) con escala `0.68`, elige
   el visual de forma determinista por aldeano (seed de `id` + nombre +
   peinado), clasifica el tono de piel en bandas (`light`/`medium`/`dark`) y
   calcula la orientación (frente/espalda/lado) por el movimiento previo.
6. **Sprites y recorte**: [spriteLoader.ts](src/render/spriteLoader.ts) mantiene
   cachés de sheets y de recortes; la eliminación de fondo usa un *flood-fill
   BFS desde el perímetro* (modo `flood`) con tolerancia RGB (por defecto 38,
   JPEG usa ~22-24) y una limpieza de halo de 1px para JPEG preservando los
   contornos oscuros. El modo `opaque` conserva el tile tal cual.

## 5. Inventario de sprites

Directorio `public/assets/sprites/`, mapeado en `SHEET_PATHS`
([spriteLoader.ts](src/render/spriteLoader.ts)) y en `PORTABLE_SPRITE_FILES`
([build-portable.mjs](scripts/build-portable.mjs)):

| Archivo                          | Clave (`SpriteSheetKey`) | Contenido                                                     |
| -------------------------------- | ------------------------ | ------------------------------------------------------------- |
| `terrain-crops.png`              | `terrain`                | Terreno y cultivos                                            |
| `buildings-plaza.png`            | `buildings`              | Edificios y plaza central                                     |
| `forest-mountains.png`           | `forest`                 | Bosque y montañas                                             |
| `wildlife-resources.png`         | `wildlife`               | Fauna y nodos de recursos                                     |
| `villagers-adults.png`           | `adults`                 | Adultos base (frente/espalda/lados, idle/walk)                |
| `villagers-children.png`         | `children`               | Niños base (direccional)                                      |
| `villagers-variety.jpg`          | `villagersVariety`       | Variedad genérica (adultos y niños)                           |
| `villagers-men-variety.jpg`      | `menVariety`             | Hombres                                                        |
| `villagers-women-variety.jpg`    | `womenVariety`           | Mujeres                                                        |
| `villagers-elders-variety.jpg`   | `eldersVariety`          | Ancianos                                                       |
| `villagers-children-variety.jpg` | `childrenVariety`        | Niños por banda de tono de piel (light/medium/dark)           |
| `wildlife-cats-bears.jpg`        | `catsBears`              | Gatos (domésticos/salvajes) y osos                            |
| `dog-and-fish.jpg`               | `dogFish`                | Perro guardián y peces de río                                 |
| `university-campus.jpg`          | `university`             | Campus universitario (hall, alas, patio, lámparas, cartel)    |
| `graveyard-kit.jpg`              | `graveyard`              | Mausoleo, portón, lápidas, criptas, túmulo, árboles secos, lámpara, muro, fantasma, huesos, flores |

**Diversidad de aldeanos** (datos de apariencia en `Agent`, generados/aleatorios
en [engine.ts](src/simulation/engine.ts) y estilizables por Qwen en `rules.ts`):
- **Piel**: 6 tonos (`#fde2c4` … `#784421`), clasificados en 3 bandas para elegir sprite.
- **Rostro/cabello**: 6 peinados (`short`, `long`, `mohawk`, `curly`, `ponytail`, `bald`) y múltiples colores de pelo.
- **Ropa**: paleta de colores de camisa (`#3b82f6`, `#ef4444`, …).
- **Edad**: niño (≤5), adulto (18-59), anciano (≥60) con sprites separados.
- **Sexo**: `M`/`F` con bancos de sprites distintos.

## 6. Reglas de simulación

### Mundo y geografía

- Mapa **1440×960**. Bosque al oeste (`x ≤ 330`, `FOREST_MAX_X`), montañas al
  este (`x ≥ 1110`, `MOUNTAIN_MIN_X`), valle central. Río horizontal
  (`RIVER_TOP_Y=446`, `RIVER_BOTTOM_Y=514`) que divide Zona Norte
  (`y=26..424`) y Zona Sur (`y=532..928`). El puente (`BRIDGE_CENTER_X=720`,
  ancho 36) es el único paso entre zonas.
- Biomas: Pradera, Bosque, Árido y Tundra. Estaciones: Primavera, Verano,
  Otoño e Invierno (30 días cada una, **120 días = 1 año**). Climas: soleado,
  lluvia, sequía, tormenta y tormenta eléctrica.
- Tiempo: 1 día = 840 minutos de día (desde 360) + 600 de noche (desde 1200).
  Velocidades: pausa, ×1 (7m día / 3m noche), ×2, ×4. **1 día = 1 año** de vida.
- Eras (`ERA_METADATA`): Primitiva (0), Piedra (45), Carpintería (125), Hierro
  (245) y Civilización (420), con mínimos de conocimiento y de casas.

### Hitboxes / colisiones

- Aldeanos: radio circular (niño 5.5, adulto 7.5) con separación por pares en
  `resolveAgentHitboxSeparation` (2 pasadas); los que están dentro de edificios
  se excluyen.
- Animales: radio 8 con `resolveAnimalObstacleStep` / `isPointBlockedForAnimal`.
- Estructuras con límites de obstáculo: casas, granjas, edificios especiales y
  puente (`getHouseObstacleBounds`, `getFarmObstacleBounds`,
  `getSpecialBuildingObstacleBounds`, `getBridgeObstacleBounds`).
- El río bloquea el movimiento (`isPointInRiverWater`) salvo por el puente
  (`isBridgePassable`). Los aldeanos y recursos no cruzan sin puente.
- Los nodos de recursos no se superponen (`findNearestClearResourceSpot` /
  `findNearestClearGroundSpot`).

### Generación de recursos por bioma

- **Bosque (oeste)**: `food`, `wood`, `pine_wood`, `maple_wood`, `oak_wood`.
- **Montañas (este)**: `stone`, `copper`, `iron`, `silver`, `gold`.
- **Valle (centro)**: `coins` (monedas sueltas).
- Los nodos son **finitos** (`maxAmount=8`); al agotarse (`depleted`) entran en
  reposo y regeneran su cantidad tras un temporizador. El río repone su cardumen
  cada 3 días (`RIVER_FISH_RESTOCK_DAYS`).
- El acceso a maderas nobles (Pino 10%, Arce 50%, Roble 80%) y a minerales exige
  el skill/umbral de carpintería o minería correspondiente.

### Caminos

- Cuadrícula ortogonal (`ROAD_GRID_SIZE=24`), tipos `dirt`/`stone`/`reinforced`.
- Faroles (`hasLamp`/`lit`) para iluminación nocturna y protección de ánimo.
- `routeOrthogonalRoadPath` y `findNextUsefulRoadSegment` generan rutas
  conectadas; `addRoadTile` valida adyacencia y obstáculos. Mantenimiento cada 30
  días con costos por lote (`getRoadMaintenanceCost`).

### Economía y supervivencia

- **Economía respaldada en metales**: oro (25 monedas/unidad) y plata (10) en
  reserva (`EconomyReserve`); la emisión de monedas está limitada por la reserva
  (`mintBackedCoins`), impuestos (5% por defecto), préstamos bancarios con
  interés y precios de mercado dinámicos con inflación
  (`updateDynamicMarketPrices`).
- **Supervivencia**: hambre, energía, salud y felicidad. Sin casa **no se puede
  descansar** y de noche bajan energía/salud. Enfermedades (5, incl. Cáncer
  incurable), incendios que degradan estructuras, ataques de bestias salvajes
  (oso/gato salvaje) y envejecimiento/muerte.
- **Reproducción**: parejas (≥15 para pareja, ≥20 para reproducirse), embarazo de
  3 días, herencia de traits, familias/linajes y nombres elegidos por Qwen.
- **Oficios y habilidades**: 21 oficios y 25 habilidades desbloqueables por
  conocimiento; maestría por oficio (Operario ≤30, Comerciante 31-70, Maestro
  >70, máx. 3 maestrías).

## 7. Flujo de trabajo y estándares para cambios futuros

1. **Tipado estricto**: toda entidad se declara en
   [src/types/simulation.ts](src/types/simulation.ts) antes de usarse. Evitar
   `any`; usar los unions ya definidos (`JobType`, `TaskType`, `QwenAction`,
   etc.).
2. **Probar la compilación**: `npm run lint` (es `tsc --noEmit`) debe pasar sin
   errores antes de dar por terminado un cambio. No hay ESLint en el proyecto.
3. **No romper sistemas existentes**: la simulación es altamente interconectada
   (reglas → economía → construcción → reproducción). Ante cambios en
   `rules.ts`, revisar quién importa la función/constante antes de alterar su
   firma. Correr las pruebas (`node:test`) si tocan áreas cubiertas.
4. **Respetar la separación**: no importar módulos de `src/render/` desde
   `src/simulation/` (la única excepción consolidada es el wrapper `renderWorld`
   en `engine.ts`). El renderizado **lee** el estado pero nunca lo muta.
5. **Nuevos sprites**: añadir la clave en `SpriteSheetKey` + `SHEET_PATHS` +
   `SHEET_DEFAULT_BG` ([spriteLoader.ts](src/render/spriteLoader.ts)) y en
   `PORTABLE_SPRITE_FILES` ([build-portable.mjs](scripts/build-portable.mjs))
   para que el HTML portable los embeba. Mantener el fallback procedural.
6. **Convenciones gráficas**: conservar `imageSmoothingEnabled = false`,
   coordenadas enteras con `Math.round` y el orden Z de `worldRenderer.ts`.
7. **Versiones de esquema**: el estado guardado usa `CURRENT_SCHEMA_VERSION`
   (hoy `3`). Cambios incompatibles en `SimulationState` deben migrarse en
   `migrateAndRecoverVillageState` / `hydrateSimulationState`.
8. **Claves de API**: configurarlas del lado del servidor (`.env`); no versionar
   secretos. Usar `.env.example` solo con nombres de variables.
9. **Commits y PRs**: mensajes en el estilo del historial (`feat:`, `fix:`,
   `feat(assets):`). No commitear `dist/`, `data/` ni `node_modules/`.
