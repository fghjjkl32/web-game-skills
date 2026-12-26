[한국어](README.md) | [English](README.en.md) | [日本語](README.ja.md) | [简体中文](README.zh-CN.md) | **Español**

# web-game-skills

Skills que evitan que los agentes de programación cometan los mismos errores cada vez que crean un juego para navegador. Usan el formato abierto [Agent Skills](https://agentskills.io/specification) (`skills/<name>/SKILL.md`), así que los mismos archivos funcionan en Claude Code, Codex CLI, Gemini CLI, Cursor y GitHub Copilot.

Hay 15 skills, y una de ellas, `process-cleanup`, también funciona como hook del agente. Cada skill combina las reglas que el agente debe seguir con scripts que permiten hacerlas cumplir: un driver que juega en un navegador headless, un verificador de procedencia de recursos, un simulador de equilibrio, un selector de partículas del coreano y más.

![El juego de ejemplo Timber Camp, controlado por el script de prueba de juego](docs/images/timber-camp-play.gif)

## Por qué

Si le pides a un agente que «haga un juego», muchas veces obtienes algo que funciona pero que resulta raro en cuanto una persona lo mira. Cada regla de este repositorio nació de un problema que alguien señaló en un juego real creado por un agente.

| Síntoma | Causa | Qué hace el kit |
|---|---|---|
| «Todas las pruebas pasan», pero el botón de inicio no hace nada | Las pruebas unitarias y los bots leen el estado interno. En pestañas headless, `requestAnimationFrame` puede detenerse y el canvas se renderiza en negro | `web-game-playtest` juega con entradas reales de ratón y teclado y toma una captura en cada paso. Si un agente no jugó de verdad, su informe debe empezar con «Not actually playtested» |
| Los iconos con emoji, las cajas CSS redondeadas y los personajes dibujados con formas de canvas hacen que los jugadores digan que «parece hecho por una IA» | Los agentes eligen lo que sea más rápido de dibujar | La checklist de `game-anti-slop` prohíbe todo eso, y `asset-harmonize` busca paquetes con licencia abierta y comprueba que combinen entre sí |
| Se cuelan gráficos con licencia desconocida o faltan créditos | Se confunde una página que dice «gratis» con una licencia | Cada recurso queda registrado con su origen, licencia y sha256 en `assets/manifest.json`; `asset-check.mjs` rechaza las licencias NC, ND y desconocidas, y reúne los avisos de CC-BY y similares en `THIRD_PARTY_NOTICES.md` |
| Dos horas repitiendo la misma partida antes de desbloquear algo nuevo | Casi nadie comprueba los costes fijados a mano contra el tiempo real de juego | `game-balance-sim` calcula en segundos el tiempo hasta cada hito y los atascos para varios tipos de jugador |
| La interfaz en coreano muestra «삽가» o «물으로» (partículas mal elegidas) | La partícula está fija en el código después de una variable | `josa.js`, de `korean-ui-copy`, elige la partícula según la consonante final de la palabra, la regla de la ㄹ, los números y las siglas |
| Los servidores de desarrollo y Chrome headless siguen consumiendo CPU durante horas después de que el agente termina | Se olvidan los procesos en segundo plano, y `pkill node` se lleva por delante los procesos del propio usuario | `process-cleanup` registra solo los PID que inició el agente y detiene solo esos |
| Las partidas guardadas desaparecen tras una actualización | Se sobrescribe una partida antigua que no se pudo cargar, o `localStorage.clear()` borra otros juegos del mismo origen | `save-migration` ofrece un almacenamiento versionado con migraciones y copias de seguridad |
| Querías un prototipo rápido y te llegaron rondas de crítica e imágenes para la tienda, además de la factura de tokens | Nadie fijó el objetivo antes de empezar | `game-scope` pregunta desde el principio el nivel, el presupuesto, las skills y la línea de arte, y lo guarda en `brief.md`, que todas las demás skills leen primero |
| El brief menciona skills que el agente nunca abre antes de decir «terminado» | Las skills se eligen al principio y nada comprueba al final que se aplicaron | `game-scope` escribe `checklist.md` con lo que cada skill debe dejar hecho y dónde está la prueba; antes de dar el trabajo por terminado, el agente vuelve a leer el `SKILL.md` de cada skill y completa las pruebas, y `audit.mjs` falla si falta algún archivo de prueba |
| Una demo sin tutorial, sin pausa, sin pantalla de fin de partida y con la puntuación en letra pequeña en una esquina | Se programan las reglas y se olvidan el flujo de pantallas y la guía | `game-ui-ux` exige, incluso en nivel demo, una pantalla de título con silencio, un tutorial con coachmarks, una tarjeta de presentación por elemento, un HUD legible, pausa y pantallas finales con reintento, y lo revisa sobre capturas con una lista numerada |

## Las skills

| Skill | Función | Cuándo se usa | Resultado |
|---|---|---|---|
| `game-scope` | Pregunta en una sola pantalla el nivel (prototipo, demo, versión gratuita pulida, comercial), el presupuesto de tokens, las skills que se usarán y la línea de arte (code, open, gen); al final, comprueba que se aplicaron todas las skills elegidas | Un juego nuevo, una función grande, un cambio de alcance o de presupuesto, comentarios sobre gustos que valga la pena conservar, justo antes de dar un juego por terminado | `.web-game-skills/brief.md`, `.web-game-skills/rules.md`, `.web-game-skills/checklist.md`, el resultado de `audit.mjs` |
| `game-core-fun` | Antes de hacer gráficos, crea dos o tres candidatas de acción principal solo con formas simples, comprueba con bots si pulsar sin pensar funciona igual de bien que pensar y se detiene para que una persona juegue y elija una | Al empezar un juego o un sistema nuevo de combate, puzles o progreso; cuando alguien dice que es aburrido | Prototipos con formas simples, resultado de `bot-check.mjs`, `.web-game-skills/core-fun.md` |
| `game-anti-slop` | Checklist de aspecto, comprensión, onboarding, progresión, combate y textos, aspectos por defecto prohibidos (como figuras de neón sobre una cuadrícula oscura), más un ciclo de revisión con varios críticos | Cuando el diseño está en borrador y antes de pasarle una build a una persona | Resultados de la checklist, `look-check.md`, puntuación de 1 a 10 por área con correcciones concretas |
| `game-ui-ux` | Flujo de pantallas (título, pausa, fin de partida, nivel superado), un HUD legible dentro del mundo, texto de 14 px o más en un canvas ajustado a `devicePixelRatio`, interfaz hecha con los recursos gráficos, una tarjeta de presentación por elemento, tutorial con coachmarks, motivos de fallo, objetivos y progreso | Al crear o revisar el HUD, los menús o el tutorial; comentarios de que el juego es «poco amable»; antes de pasar una demo o algo mayor a una persona | Revisión numerada en `.web-game-skills/ui-audit.md` |
| `asset-harmonize` | Elige la línea de arte, busca y descarga paquetes abiertos, compara su estilo, los recolorea según la paleta, genera efectos pixel art con los colores del juego y registra su procedencia | Cuando se necesitan sprites, tiles, interfaz, iconos o sonidos; revisión de licencias antes del lanzamiento | Hoja comparativa en PNG, imágenes recoloreadas, hojas de sprites de efectos, `assets/manifest.json`, `THIRD_PARTY_NOTICES.md` |
| `game-balance-sim` | Lleva las fórmulas de la economía a un módulo puro y las simula en modo headless | Mejoras, desbloqueos, progresión idle o incremental | Tabla de tiempo hasta cada hito por estrategia, lista de atascos, parámetros ajustados a un tiempo objetivo |
| `korean-ui-copy` | Partículas del coreano automáticas y reglas de tono para la interfaz (los botones son sustantivos o «~하기»; las descripciones, una sola frase en 합니다체, el registro formal) | Al escribir o revisar textos de interfaz en coreano | Cadenas que pasan por `josa()` y `format()`, textos corregidos |
| `game-feel` | Hitstop, sacudida de pantalla basada en trauma, easing, sincronización del sonido y un ritmo de entrada sin prisas; desde el nivel demo, respuesta y sonido para cada evento principal, con opción de silencio | Las acciones se sienten planas, o la sacudida es tan fuerte que resulta desagradable | Respuesta por evento construida con los helpers de `feel.mjs`, controles deslizantes para que una persona ajuste los valores (`tune-panel.mjs`), `feel.md` con fotogramas como prueba |
| `save-migration` | Partidas guardadas versionadas, migraciones, copias de seguridad, claves con prefijo | Cambia el formato de guardado, o se publica una actualización para gente que ya tiene partidas | El almacenamiento `save.mjs` y un fixture de prueba por versión |
| `game-performance` | Mide percentiles del tiempo de fotograma y los tirones, y luego revisa en orden las causas habituales | Caídas de fotogramas, arranque lento, coste en pantallas de alta densidad, dispositivos de gama baja | Resultados de `frame-probe.mjs` (p50, p95, p99, número de tirones), opciones de calidad |
| `p2p-multiplayer` | WebRTC con autoridad del anfitrión, códigos para unirse, gestión de un anfitrión que se va | Juego en línea entre navegadores sin servidor de juego | Estructura de anfitrión y cliente, pasos de prueba con dos pestañas y con dos equipos |
| `web-game-playtest` | Un driver que maneja Chrome headless con entradas reales, y las reglas de una prueba de juego | Antes de pasarle una build a una persona; un juego headless que se congela o se ve en negro | Capturas, `console.log`, un informe de prueba con formato fijo |
| `web-game-deploy` | Builds en un solo HTML, GitHub Pages, itch.io, trampas de caché de la CDN | Publicar el juego en cualquier sitio más allá del servidor de desarrollo | Un solo archivo HTML generado con `inline-build.mjs`, una checklist de despliegue |
| `game-store-kit` | Reglas y tamaños para miniaturas, cápsulas, iconos y capturas; clips en GIF, WebP y MP4 | Páginas de tienda, portales de juegos, publicaciones en comunidades, imágenes del README | Imágenes en todos los tamaños (`fit.py`), clips (`clip.sh`) |
| `process-cleanup` | Registra y detiene solo los procesos que inició el agente; funciona como skill y como hook para cada agente | Al iniciar servidores de desarrollo o navegadores headless; al terminar una sesión | Un archivo de registro y la lista de procesos que detuvo |

[AGENTS.md](AGENTS.md) le indica al agente qué skill corresponde a cada situación.

## Cómo funciona

### Las skills se cargan solo cuando hacen falta

Con Agent Skills, el agente lee al arrancar solo el `name` y la `description` de cada skill, unos 100 tokens por skill. Cuando una tarea coincide con una descripción, lee ese `SKILL.md`; abre los archivos de `references/` a los que apunta el cuerpo solo si los necesita, y ejecuta los `scripts/` sin leerlos. Por eso, tener instaladas quince skills no cuesta casi nada en trabajos que no tienen que ver con juegos.

```
skills/web-game-playtest/
  SKILL.md          ← se lee cuando la tarea encaja (75 líneas)
  references/       ← se lee solo si el cuerpo lo indica
  scripts/          ← se ejecuta, no se lee (cdp-play.mjs)
```

### Flujo

```mermaid
flowchart TD
  A[game-scope<br/>nivel, presupuesto, skills, línea de arte] --> B[".web-game-skills/brief.md<br/>rules.md"]
  B --> N[game-core-fun<br/>comparar prototipos, elige una persona]
  N --> C[asset-harmonize<br/>revisar líneas, elegir recursos, escribir el manifiesto]
  N --> D[game-anti-slop · game-ui-ux<br/>revisar el borrador de diseño]
  C --> E[Desarrollo]
  D --> E
  E -.según haga falta.-> F[game-feel · game-balance-sim · korean-ui-copy<br/>save-migration · p2p-multiplayer · game-performance]
  F -.-> E
  E --> G[web-game-playtest<br/>jugar con entradas reales, revisar las capturas]
  G --> H[game-anti-slop<br/>checklist previa a la entrega y ciclo de críticos]
  H -->|áreas por debajo de 8| E
  H --> K[game-scope<br/>revisión final: checklist.md, audit.mjs]
  K --> I[web-game-deploy]
  I --> J[game-store-kit]
  P[process-cleanup<br/>registra PID durante toda la sesión y limpia al final] -.-> G
```

El nivel y el presupuesto de `brief.md` determinan cuánto se esfuerza cada skill. Un prototipo se salta el ciclo de críticos y las imágenes de tienda, y limita la prueba de juego a cinco minutos y de tres a cinco capturas. `rules.md` reúne las reglas de gusto del usuario («nada de paletas dominadas por el rosa», «el tutorial debe bloquear las demás entradas»), una línea con fecha por regla, y esas reglas tienen prioridad sobre los valores por defecto del kit.

Con el presupuesto en `light`, el agente trabaja con una sola página (`skills/game-scope/references/light.md`) en lugar de varias skills. Solo sirve para prototipos y demos. Las pantallas necesarias se mantienen; se recortan las comprobaciones repetidas y las capturas se revisan agrupadas en una sola imagen.

### El driver de pruebas de juego

`skills/web-game-playtest/scripts/cdp-play.mjs` es un script de Node sin dependencias. Lanza su propio Chrome headless con un perfil desechable, se conecta al Chrome DevTools Protocol por WebSocket y ejecuta en orden una lista de pasos en JSON (`click`, `hold`, `until`, `shot`, etc.).

Con `--measure` mide el juego en marcha: tamaño del texto, emojis, nitidez en pantallas de alta densidad, errores, silencio, pausa y reintento, y guarda el resultado en `.web-game-skills/measure.json`. A partir del nivel demo, `audit.mjs` falla si ese resultado no existe, no se superó o es anterior al último cambio de código. No puede medir el texto dentro de imágenes o WebGL, la sensación de un sonido ni si el juego es divertido.

- Chrome arranca con renderizado SwiftShader y sin limitación en segundo plano, así que el canvas no sale en negro.
- La entrada del ratón se envía mediante eventos `Input` de CDP. Si una capa invisible tapa el botón de inicio, el clic queda bloqueado igual que le pasaría a un jugador, algo que `element.click()` nunca deja ver.
- Las teclas se despachan dentro de la página como `KeyboardEvent`, porque los eventos de teclado de CDP pueden detener los fotogramas en modo headless.
- Con `--raf`, `requestAnimationFrame` se convierte en una cola que `{"frames": n}` hace avanzar exactamente 1/60 s cada vez, con `performance.now()` sincronizado. Los mismos pasos dan el mismo resultado aunque la máquina sea lenta.
- Chrome siempre se cierra al salir, incluso si hay errores o se pulsa Ctrl-C. `{"storage": "backup"}` guarda todas las claves de `localStorage` en un archivo; `{"storage": "remove"}` borra solo las claves con un prefijo dado y se rechaza si no lo indicas.

### Seguimiento de procesos

`process-cleanup` sigue una única regla: detener solo lo que inició el agente.

1. Se registran los procesos lanzados con `track.sh -- <command>` y los servidores de desarrollo o procesos con `--remote-debugging-port` que un hook ve aparecer alrededor de un comando de shell. Solo cuentan los descendientes del proceso del agente o los procesos desacoplados al PID 1, así que nada de lo que el usuario inicie en su propia terminal llega a registrarse.
2. Cada registro guarda el PID y la hora de inicio del proceso. Si al limpiar la hora de inicio ya no coincide, ese PID lo está reutilizando otro programa y se omite.
3. Cuando termina una sesión, solo se detienen los registros de esa sesión y sus procesos hijos. Al iniciar la siguiente sesión se limpia lo que dejaron los agentes que ya terminaron.

La prueba (`skills/process-cleanup/tests/test-proctrack.sh`) lanza servidores ficticios reales y comprueba que los procesos del agente se detienen mientras que un proceso que ya existía, uno ajeno y un registro falsificado siguen vivos.

### Líneas de arte

Cada juego elige un único origen para sus gráficos. La división sigue el enfoque de [HKUDS/Game-Anything](https://github.com/HKUDS/Game-Anything).

| Línea | De dónde salen los gráficos | Disponible cuando |
|---|---|---|
| `code` | Dibujados por código, sin archivos externos (Canvas y SVG, geometría de Three.js, shaders, arte procedural) | Siempre |
| `open` | Paquetes con licencia abierta (Kenney, Pixel Frog, Quaternius, Poly Haven y otros) | Se pueden descargar y la licencia está comprobada |
| `gen` | Imágenes generadas con IA | El agente tiene una herramienta de imágenes, o hay configurada una clave de API para un adaptador incluido (OpenAI, Gemini) |

- `asset-lines.mjs` informa qué líneas puede usar esta máquina: si se puede acceder a los sitios de recursos, si ya hay paquetes en el repositorio y si están definidas las variables de las claves. De las claves solo se comprueba que existan; sus valores nunca se muestran. `game-scope` ofrece únicamente las líneas que este script indica.
- `asset-candidates.mjs` crea una página que muestra en imágenes dos o tres paquetes candidatos, y el agente espera a que elijas un número. También puedes responder «buscar otra vez» o «dibujarlo», o repartir la elección: por ejemplo, personajes de un paquete y fondo dibujado con código. `asset-check.mjs` falla si los archivos no coinciden con ese reparto. Si nadie puede responder, elige el agente y lo deja anotado en `brief.md`.
- Cada línea incluye las que tiene por debajo: un proyecto `gen` también puede incluir archivos `open` y `code`, y un proyecto `open` puede incluir archivos `code`.
- `asset-add.mjs` calcula el hash de los archivos y los añade al manifiesto. `asset-check.mjs` falla si hay archivos que no están en el manifiesto, entradas cuyo archivo ya no existe, hashes que no coinciden, archivos de una línea superior a la declarada o licencias NC, ND o desconocidas. Con `--notices` genera `THIRD_PARTY_NOTICES.md` para las licencias que exigen atribución.
- La línea `gen` parte de una especificación de estilo congelada y de una imagen de referencia aprobada por una persona. Las imágenes derivadas se generan adjuntando esa referencia, y la generación se rechaza si la especificación ha cambiado. Las llamadas al proveedor cuestan dinero, así que no se envía nada sin `--yes`.

## Agentes compatibles e instalación

| Agente | Instalación | Skills del proyecto | Skills del usuario | Hook de process-cleanup |
|---|---|---|---|---|
| Claude Code | Marketplace de plugins (abajo) | `.claude/skills/` | `~/.claude/skills/` | Incluido en el plugin |
| Codex CLI | `npx skills add` o copia manual | `.agents/skills/` | `~/.agents/skills/` | [codex-hooks.json](skills/process-cleanup/adapters/codex-hooks.json) |
| Gemini CLI | `npx skills add` o copia manual | `.gemini/skills/`, `.agents/skills/` | `~/.gemini/skills/`, `~/.agents/skills/` | [gemini-settings.json](skills/process-cleanup/adapters/gemini-settings.json) |
| Cursor | `npx skills add` o copia manual | `.agents/skills/`, `.cursor/skills/` | `~/.agents/skills/`, `~/.cursor/skills/` | [cursor-hooks.json](skills/process-cleanup/adapters/cursor-hooks.json) |
| GitHub Copilot | `npx skills add` o copia manual | `.github/skills/`, `.agents/skills/` | `~/.copilot/skills/`, `~/.agents/skills/` | [copilot-hooks.json](skills/process-cleanup/adapters/copilot-hooks.json) |

Las rutas se verificaron con la documentación oficial de cada agente el 2026-12-21 ([docs/research-notes.md](docs/research-notes.md)) y pueden cambiar entre versiones.

**Claude Code** (instala las skills y el hook)

```
/plugin marketplace add fghjjkl32/web-game-skills
/plugin install web-game-skills@web-game-skills
```

**npx skills** ([vercel-labs/skills](https://github.com/vercel-labs/skills), Node 22.20 o posterior)

```bash
npx skills add fghjjkl32/web-game-skills            # en el proyecto actual
npx skills add fghjjkl32/web-game-skills -g         # para tu usuario
npx skills add fghjjkl32/web-game-skills -a <agent> # solo para un agente
```

**Copia manual**

```bash
git clone https://github.com/fghjjkl32/web-game-skills.git
mkdir -p .agents/skills && cp -R web-game-skills/skills/* .agents/skills/   # elige la ruta en la tabla
```

Si tu agente no admite hooks, añade las [dos líneas de process-cleanup](skills/process-cleanup/SKILL.md#automatic-mode-with-hooks) al `AGENTS.md` de tu proyecto.

## Pruébalo

Háblale al agente como siempre o nombra una skill directamente.

```
Quiero un juego de navegador en el que atrapas manzanas que caen con una cesta. Primero definamos el alcance con game-scope.
```

```
Juega de verdad con la build actual y revisa las capturas. Dime dónde se atasca alguien que juega por primera vez.
```

```
Simula los costes de las mejoras. Me gustaría que la segunda zona se complete en menos de 20 minutos.
```

```
Revisa el origen y la licencia de todos los recursos, y pon en THIRD_PARTY_NOTICES todo lo que necesite créditos.
```

## Juego de ejemplo: Timber Camp

[examples/timber-camp](examples/timber-camp) es un juego pequeño hecho siguiendo las reglas del kit. Tala árboles, lleva los troncos al campamento, mejora tus herramientas en el banco de trabajo y, al final, construye una puerta y una cabaña. Sin paso de compilación y sin dependencias.

- Los gráficos son de los paquetes CC0 de Kenney (Tiny Town, Tiny Dungeon, Input Prompts Pixel). Cada archivo figura en `assets/manifest.json` y pasa `asset-check.mjs`.
- El tutorial usa coachmarks: el juego se pausa, la pantalla se oscurece y aparece una tarjeta; después solo se ilumina el objetivo y solo se permite la acción necesaria.
- Todas las fórmulas de la economía están en `src/economy.js`, que importan tanto el juego como `sim.mjs`.
- `playtest/steps.json` juega en el mismo orden que lo haría un jugador nuevo; los últimos pasos añaden troncos con `?dev` para saltarse la parte repetitiva.

```bash
cd examples/timber-camp
bash ../../skills/process-cleanup/scripts/track.sh -- python3 -m http.server 5417 --bind 127.0.0.1   # un puerto que no use otro juego, registrado para limpiarlo luego
node ../../skills/web-game-playtest/scripts/cdp-play.mjs \
  --url "http://127.0.0.1:5417/?dev&lang=en" --steps playtest/steps.json --out playtest-out/ --raf
node sim.mjs                                    # tabla de equilibrio
node ../../skills/asset-harmonize/scripts/asset-check.mjs
bash ../../skills/process-cleanup/scripts/cleanup.sh   # detiene solo el servidor iniciado arriba
```

| Tarjeta del tutorial | Banco de trabajo |
|---|---|
| ![Una tarjeta del tutorial que muestra la tecla y el ratón para la siguiente acción](docs/images/timber-camp-tutorial.png) | ![Mejorando el hacha y la mochila en el banco de trabajo](docs/images/timber-camp-upgrade.png) |

## Estructura del repositorio

```
skills/<name>/          15 skills: SKILL.md, references/, scripts/, tests/
hooks/hooks.json        hook de process-cleanup para el plugin de Claude Code
.claude-plugin/         manifiestos del plugin y del marketplace de Claude Code
AGENTS.md               indica a los agentes qué skill usar en cada caso
examples/timber-camp/   juego de ejemplo
evals/                  casos de evaluación con y sin skills, y su ejecutor
tools/                  tests, validación de skills, enlaces y privacidad
docs/                   notas de investigación, registro del proyecto, imágenes del README
```

## Requisitos

- Node 22 o posterior. El driver de pruebas de juego usa el WebSocket integrado de Node; los demás scripts de Node tampoco tienen dependencias.
- Chrome o Chromium, para las pruebas de juego y las capturas de imágenes de tienda.
- Python 3.9 o posterior con Pillow, para la hoja comparativa, el recoloreado y los tamaños de imagen de tienda (`python3 -m pip install pillow`).
- ffmpeg, para los clips en GIF, WebP y MP4.
- bash y `ps`, para la limpieza de procesos. Funciona en macOS y Linux; en Windows, usa WSL.

Para comprobar el propio repositorio:

```bash
bash tools/run-tests.sh
node tools/validate-skills.mjs
node tools/check-links.mjs
bash tools/privacy-check.sh
```

## Limitaciones

- **El kit no hace que los juegos sean más divertidos.** No aporta diversión ni criterio de diseño. Lo único que afirma es que evita los fallos de la lista anterior, y lo respaldan las pruebas de los scripts y los casos de evaluación.
- Las reglas salen de los comentarios de una sola persona sobre juegos creados por agentes. Si tus gustos son otros, escribe tus propias reglas en `.web-game-skills/rules.md`; tienen prioridad sobre los valores por defecto del kit.
- Los agentes pueden saltarse instrucciones. Algunos modelos pequeños vieron una skill en la lista y nunca la abrieron (consulta los resultados en [evals/README.md](evals/README.md)).
- Leer y seguir las skills consume tokens. Bajar el nivel y el presupuesto en `game-scope` reduce las rondas de crítica y las capturas.
- Hay 13 casos de evaluación, y solo 4 se han ejecutado con Claude Code, una o dos veces por modo. Muestran si una skill cambia el comportamiento del agente; no son un benchmark de calidad.
- Los adaptadores de `gen` se escribieron a partir de la documentación oficial y se probaron con respuestas simuladas, pero todavía no se han llamado contra las API de pago reales.

## Hoja de ruta

- **Prueba de calidad A/B a ciegas**: crear juegos de puzles, de acción y de progresión a partir de las mismas instrucciones, con y sin el kit, y pedir a personas que no sepan cuál es cuál que los jueguen y los comparen. Los resultados se publicarán en este README, sea cual sea el resultado. Una primera ejecución, no ciega, solo sirvió para encontrar huecos en el kit (los cambios de la 0.2.0); la comparación a ciegas aún no se ha hecho.
- Más casos de evaluación y más ejecuciones por caso.
- Ejecutar de verdad el runner de evaluaciones en más agentes (hasta ahora solo se ha ejecutado en Claude Code).

## Contribuir

Consulta [CONTRIBUTING.en.md](CONTRIBUTING.en.md). Los informes de errores y las peticiones de skills se gestionan con las plantillas de issues.

## Agradecimientos

La idea de dividir los gráficos en las líneas `code`, `open` y `gen` se inspira en [HKUDS/Game-Anything](https://github.com/HKUDS/Game-Anything) (MIT).

Los efectos pixel art se generan con [patch-gg/pixelfx](https://github.com/patch-gg/pixelfx) (MIT), que se descarga cuando hace falta. Este repositorio no incluye código de pixelfx.

## Licencia

[MIT](LICENSE). Los recursos de Kenney del juego de ejemplo son CC0; el archivo de licencia de cada paquete está junto a sus recursos.
