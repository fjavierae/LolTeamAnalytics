# Premade Analytics

Aplicación de escritorio para Windows (Electron) para un **premade de 5 de League of Legends**: analiza vuestras partidas, os ayuda a draftear en tiempo real, graba las partidas con sus momentos clave y recoge conocimiento del juego (meta, parches, campeones, composiciones) para no tener que salir a otras webs. Todo en español.

> No está afiliada ni respaldada por Riot Games. Ver el [aviso legal](#aviso-legal-y-fuentes).

## Descargar e instalar (para los chicos)

**Lo más fácil: bajar el instalador ya hecho.** No está dentro del código ni hay que construir nada: está en la página de **[Releases](https://github.com/fjavierae/LolTeamAnalytics/releases)** (en GitHub, columna derecha del repositorio → *Releases*). Descarga el último:

- `Premade Analytics Setup x.y.z.exe`: instalador normal (recomendado).
- `PremadeAnalytics-portable.exe`: no instala nada, se ejecuta tal cual.

Windows puede avisar con *«Windows protegió su PC»* porque la app no está firmada: **Más información → Ejecutar de todos modos**.

Después, consigue **tu propia API key de Riot** (ver abajo) y pégala en **Ajustes**. Al guardar, la app descarga vuestro historial en segundo plano.

### Si prefieres ejecutarla desde el código (se actualiza sola)

1. Instala **Node.js LTS** (<https://nodejs.org>) y **Git** (<https://git-scm.com/download/win>).
2. Descarga el repositorio una sola vez: en GitHub, **Code → Download ZIP** no vale para actualizarse; usa **Code → Open with GitHub Desktop**, o en una carpeta: `git clone https://github.com/fjavierae/LolTeamAnalytics.git`.
3. Haz doble clic en **`Premade Analytics.exe`** (en la carpeta del repositorio). Cada vez que lo abres comprueba si hay una versión nueva en GitHub, la descarga (`git pull`), instala lo que falte (la primera vez tarda un par de minutos) y abre la app. Si hubo novedades, te las enseña. Sin internet abre la versión que tengas.
   - Si en esa carpeta hay cambios propios que impiden actualizar, no toca nada y abre la versión que tienes.
   - Windows puede avisar de que el programa no está firmado: **Más información → Ejecutar de todos modos**.
   - Se puede crear un acceso directo al escritorio (clic derecho → Enviar a → Escritorio).
   - Para regenerar el `.exe` tras tocar `build/launcher/Launcher.cs`: ejecuta `build/launcher/build-launcher.bat` (usa el compilador que ya trae Windows).

### Construir el instalador tú mismo

```bash
npm install
npm run dist          # instalador + portable en la carpeta dist/
npm run dist:simple   # igual, pero sin tocar iconos ni firmas
```

Si `npm run dist` falla con *«Cannot create symbolic link»* (o un error de `winCodeSign`), es un permiso de Windows: usa `npm run dist:simple`, o activa el **Modo desarrollador** de Windows (Configuración → Privacidad y seguridad → Para desarrolladores), o ejecuta la terminal como administrador.

> Los instaladores **no se guardan en el repositorio** (pesan más de 100 MB y GitHub no los admite como archivos normales): se publican en *Releases*. Cuando se sube una etiqueta `v*` (por ejemplo `v1.1.0`), una acción automática de GitHub los construye y los publica sola.

Sin key válida la app arranca en **modo DEMO** con datos inventados, para que veas cómo es.

### API key de Riot

Cada uno usa **su propia clave**; la app no lleva ninguna dentro (las políticas de Riot no lo permiten).

1. Entra en <https://developer.riotgames.com> con tu cuenta de Riot.
2. Copia tu **Development API Key** (empieza por `RGAPI-`).
3. En la app: **Ajustes → API key**, pégala y guarda.

Las Development Keys **caducan a las 24 horas**: cuando la app avise de que la clave dejó de ser válida, regenérala en el portal y pégala de nuevo. Para una clave que no caduque hay que registrar la app en el portal de Riot (producto personal); esa clave es del producto y se puede compartir entre quienes lo usan.

Por defecto, los jugadores configurados son los del premade original. Cada uno puede cambiarlos en **Ajustes** (Riot ID = nombre + tag) y, al entrar, la app pregunta **quién eres** para centrarse en ti y con quién juegas hoy.

## Qué hace

Al pasar el ratón por una sección del menú se despliegan todas sus pantallas:

| Sección | Pantallas |
|---|---|
| **Inicio** | **Hoy** (lección, práctica, repaso y misión) |
| **Draft** (botón grande) | **Draft en vivo** · **Duelo contra IA** · Composiciones |
| **Entrenar** | Maestría · Coach · Mi plan · **Fundamentos** · **¿Qué harías?** · Guía de comps · LoLdle |
| **Partidas** | Historial · **Grabaciones** · Cuaderno |
| **Equipo** | Resumen · Jugadores · Progreso · Sinergias · Noches y LP · Macro · Wrapped |
| **Campeones** | Tus campeones · Tier list · Enciclopedia · Meta pro · Parches |
| **Mapa** | Mapa estratégico |
| | Ajustes |

### Draft

- Pantalla tipo champ select: tu equipo a la izquierda, el rival a la derecha, con el arte de cada campeón.
- Orden de prioridades: **1) composición** (plan: engage, poke, protect, pick, dive, split), **2) nivel de cada jugador con sus campeones** y **3) fase de líneas**. Te propone qué banear, qué pickear y con qué runas, hechizos y objetos.
- Detecta el **champ select del cliente de League** (opcional) y te lleva solo al draft. Si el cliente no da la posición de los rivales, la deduce.
- **Llevar al juego** desde el draft: preselecciona tu campeón (sin bloquearlo) e importa runas, hechizos y objetos del cruce o los habituales, con el detalle del matchup y los consejos al lado.
- Lo que ya ha picado el rival o un compañero, o está baneado, **no se recomienda**. Al empezar la partida, el draft y el matchup **se quedan en pantalla** para consultarlos jugando, hasta la próxima selección o hasta que los cierres.
- **Picks flex**: marca un campeón como «línea por decidir» y la app propone la mejor línea entre los del premade (nunca mueve a los jugadores aleatorios).
- Ficha rápida de cualquier campeón con atajos: `I` tu pick, `←` `→` recorrer campeones, `1`–`4` pestañas, `Esc` cerrar.
- **Duelo contra IA**: draftea con el orden real de baneos y picks contra una IA que también juega a un plan de composición (oculto hasta el final). La IA, las pistas, los bans y los picks del draft en vivo y «Sugerir draft» salen del mismo evaluador (funciones, mecánicas, sinergias, amenazas del rival y riesgos), con el porqué de cada elección; solo se propone un campeón en líneas que de verdad juega. Es una valoración estratégica: el % de victoria que aparece es una estimación orientativa aparte.
- **Informe del draft** (al acabar un duelo y en el informe antes de la partida): puntuaciones por apartado, ocho situaciones de pelea de cinco, fases de la partida, qué puede hacer cada equipo con 2k, 3k o 5k de oro menos, formas de ganar, ventajas, debilidades y picos de poder. Es razonamiento sobre las piezas de cada equipo, no una probabilidad; los picos por fase son criterio de juego.

### Análisis y entrenamiento

- Análisis de cada partida con **diagnóstico causal** (qué pesó en el resultado), mapa de muertes, línea temporal y enlaces **directos al vídeo** de cada momento.
- **Mi plan** con objetivos **por partida**: uno o dos pequeños para la próxima (sin morir antes del 10, farmeo a los 10, oro a los 15, pocas muertes en el mid game, no morir antes de un objetivo, estar cerca de dragón/Heraldo/Barón, control wards, visión, participación en kills). Se marcan solos con la línea de tiempo de cada partida, con las últimas marcas y la racha; el coach propone lo que más se falla (con más peso el mid game) y se pueden elegir a mano. La posición de cada jugador se guarda cada minuto solo en las partidas descargadas desde ahora: en las antiguas, las comprobaciones de posición no se miden. Las metas numéricas son referencias propias, no datos de Riot.
- **Hoy**: una sola cosa cada vez. Seis lecciones cortas sobre fallos que la app sabe medir, con dos preguntas cada una; la práctica se comprueba sola en las 10 partidas siguientes y da un veredicto.
  - **Para volver:** 5 tarjetas al día con repaso espaciado (preguntas y momentos de tus propias partidas), una misión por semana y un nivel por competencia (estudiada, aplicada, consolidada). No puntúa ganar ni jugar mucho.
- **Maestría**: eliges un campeón para aprenderlo y ves un camino de cinco niveles con misiones medidas en tus partidas, los cruces de línea en órbita (aprendidos, en proceso o sin jugar) y una estimación según las partidas por semana
- **Fundamentos**: ruta en cuatro bloques (45 lecciones cortas: base, intermedio, avanzado y «Por línea y etapa», con la fase de líneas, la mitad y el final de cada posición; solo cuentan en tu ruta las de tu línea; con esquemas de oleada), cada una con vídeos de YouTube (se ven dentro de la app; con «No me sirve» se apartan y se copia la lista para cambiarlos), botón para marcarla como aprendida y, donde se puede medir, tu dato real.
- **¿Qué harías?**: momentos de tus partidas (quedarte en línea o moverte; qué hacer con un objetivo en juego). Ves a tu equipo en el mapa, eliges y después aparecen los rivales, lo que hiciste y lo que pasó. No hay respuesta correcta. Usa las posiciones minuto a minuto: Riot no guarda dónde estaban los súbditos.
- **Pizarra**: encima de las grabaciones, de «¿Qué harías aquí?», del mapa de «¿Qué harías?» y del minimapa de una partida se puede pintar (lápiz, flecha, círculo, colores) para explicar jugadas, y copiar la imagen para pegarla en Discord. En un vídeo, lo pintado se borra al seguir reproduciendo.
- Coach con hábitos a corregir y plan de entrenamiento medible, entrenamiento individual para jugar en solo.
  - Las metas de cada partida van por puesto (la mediana de vuestras victorias, con topes). Un patrón o un hábito solo se señala si aparece al menos 15 puntos más en las derrotas que en las victorias, y los errores cometidos con la partida ya perdida no cuentan. «Partidas para revisar» sale de las tres últimas semanas.
- **Tier list**: una tier list de comodidad por jugador **y por posición** (S/A/B/C/«quiero probar»), rellenable con las partidas; **repartos recomendados** de posiciones (con sus mejores campeones, para llevar al draft) y consejos para ampliar la champion pool. Las composiciones y el draft tienen en cuenta esas listas.

- El coach puede ponerse en silencio con **No molestar** en su globo (queda el dibujo y solo habla si lo pulsas). Al abrir la app sin haber elegido quién eres sale una franja arriba, no un diálogo que tape la pantalla.

### Composiciones (Draft → Composiciones)

- Con la champion pool de los cinco: lo que cada uno juega de verdad (partidas y winrate), a qué otras posiciones llega y si su pool es corta; drafts recomendados con vuestras posiciones, alternativas con cambios de posición o campeones flex, y un orden de pick sugerido. «Llevar al draft» lo carga en el Draft.

### Historial de partidas (Partidas → Historial)
«En grupo» lista las partidas con 2 o más de vosotros. «Individuales de cada uno» enseña las de Solo Q que cada jugador juega sin nadie del grupo (las últimas 100 de cada uno): una tarjeta por jugador con su porcentaje de victorias, su KDA y sus últimas 10 partidas, y al pulsarla se filtra la lista. Estas partidas no llevan línea temporal, así que su análisis enseña estadísticas y comentarios por jugador.

### Wrapped (Equipo → Wrapped)
Tu año en la Grieta en láminas de 1080 × 1920 para subir a historias: horas, campeones, mejor partida, dúo, némesis, rachas, estilo de juego y un resumen del grupo. «Descargar mi año completo» baja las partidas que faltan (con tu API key; puede tardar unos minutos). Se guardan en Imágenes → Premade Analytics o se copian al portapapeles.

### Banquillo

- En Ajustes → «Banquillo» se apuntan los suplentes (nombre y tag). Cuando falta alguien, pulsa tu nombre (arriba a la derecha) → «Alineación de hoy» y elige quién ocupa cada puesto: la app se recarga con esos cinco (historial, draft y coach) y el suplente toma la posición del puesto.

### Música del champ select

- **Música del champ select (opcional)**: copia un audio tuyo (mp3, ogg, m4a, wav, flac u opus) en la carpeta `musica` (junto al código o en `%APPDATA%\Premade Analytics`, también desde Ajustes → «Abrir la carpeta de música») y suena en bucle, con fundido, mientras dura el champ select. Se activa y se ajusta el volumen en Ajustes. La app no incluye ni descarga música, y la carpeta no va en el repositorio ni en el instalador.

### LoLdle

- Adivina el campeón en cuatro modos: **clásico** (género, posición, especie, recurso, alcance, región y año), **habilidad**, **splash** e **historia**. El **reto diario** sale de la fecha y es el mismo para todo el grupo (con la misma versión de la app); el modo **libre** no tiene límite. Rachas, estadísticas y resultado copiable para Discord sin nombres.
- Región, año, recurso, alcance y posiciones salen de [Meraki Analytics](https://github.com/meraki-analytics/lolstaticdata) (parche 16.23); la especie y los dos campeones que allí faltan están clasificados a mano en `renderer/js/loldledata.js`, donde se pueden corregir.

### Grabación (opcional, activada por defecto)

- Graba la partida automáticamente, con el sonido del ordenador (juego y lo que oyes de la call) y tu micrófono; se puede cambiar a solo ordenador o sin sonido en Grabaciones. Si no se oye tu voz, en Grabaciones elige **tu micrófono** (por defecto usa el predeterminado de Windows, que puede no ser el que usas) y pulsa **Probar micrófono**. Se guarda en `Vídeos\Premade Analytics`. **Espacio:** en Grabaciones puedes bajar el bitrate (desde 1 Mb/s) y poner un **espacio máximo** de la carpeta y/o **borrar las que pasen de N días**: se eliminan las más antiguas, al terminar una partida, al abrir la app y cada 6 horas; nunca la última grabada, ni las marcadas «conservar» o con notas. Al cambiar el límite te dice cuántas se borrarían antes de hacerlo.
- Interruptor general arriba, en el menú, y casilla «grabar esta partida» en la pantalla de Draft.
- Marcadores de kills, objetivos y errores sobre el vídeo, y notas por momento.
- Si graban la call, **avisad a quien esté en ella**.
- **Minimapa del vídeo:** en el análisis de una partida con grabación, «Analizar el minimapa» lee el vídeo en tu ordenador (unos 30 s por partida). Muestra un resumen (peleas a ciegas, objetivos a los que llegasteis tarde, tus muertes desde la niebla), una franja con cuántos rivales se veían en cada momento, un **mapa reproducible** con la posición de todos cada 10 s, a qué rival se veía más y menos, y los momentos clave con botón ▶ al vídeo. Reconoce los iconos de campeón comparando imágenes (sin IA) y se calibra solo con las posiciones por minuto de Riot. Límites: solo ve lo que enseña el minimapa (un rival en la niebla no aparece), reconoce alrededor del 30–40 % de los iconos por fotograma y está probado con vídeos de 1080p con el minimapa en la esquina inferior derecha.
- **Fin de partida:** al terminar de grabar sale un resumen y, cuando Riot publica la partida (un par de minutos), tus objetivos cumplidos y fallados. Después se lee el minimapa solo.
- **¿Qué harías aquí?:** el vídeo se para unos segundos antes de una muerte tuya o de un objetivo rival, eliges qué harías y luego ves lo que pasó. Lo que cambiarías queda como nota (las grabaciones con notas no se borran solas).

### Biblia de LoL

- **Meta pro** desde Leaguepedia, **parches** oficiales analizados (buffs/nerfs por campeón), enciclopedia de campeones con consejos, habilidades, runas y objetos de partidas profesionales, y teoría de composiciones.
- **Matchups de lolmatchups.gg**: al abrir la ficha de un campeón (o al estudiar tu duelo) la app lee su tabla Master+ (win rate, oro al 15, partidas y un resumen del consejo), de una en una, y la guarda 3 días en tu equipo, con enlace a la página original. Uso personal; si la web cambia o lo piden, se quita.
- **Datos de OP.GG**: la app consulta una vez por parche el servidor público de OP.GG (solo queue y Master+: runas, hechizos, objetos, duelos, sinergias de dúo y bans) y lo guarda en tu equipo (`opgg.json`), sin volver a pedirlo. Tarda unos 10–15 minutos en segundo plano, se reanuda si cierras la app y se puede desactivar en Ajustes. Es para uso personal; los datos no se reparten con la app.

## Datos y privacidad

- Todo se guarda **en tu ordenador**: configuración y caché en `%APPDATA%\Premade Analytics`, grabaciones en `Vídeos\Premade Analytics`. No hay servidor propio ni telemetría.
- La app habla con: la API de Riot, Data Dragon y Community Dragon (datos estáticos), las notas de parche de Riot, Leaguepedia (meta pro) y, en local, con la Live Client Data API y el cliente de League si activas el champ select en vivo (lo lee, reconoce qué miembro de tu grupo ocupa cada posición y, solo cuando tú lo pides, preselecciona tu campeón sin bloquearlo e importa hechizos, runas y objetos).
- La clave de API queda en tu `config.json`, no se envía a ningún sitio salvo a Riot.

## Estado y limitaciones

Esto es un proyecto personal, hecho para jugar entre amigos:

- La **grabación** y la **lectura del champ select** no se han probado con una partida real ni con el antitrampas de Riot. Si el vídeo sale negro, cambia «Qué se graba» a *Pantalla completa* en Grabaciones; usa «Probar captura» antes de una partida.
- Las **recomendaciones de composición** (planes, flex, bans por composición) son reglas generales del juego, no estadísticas ajustadas con partidas; el modelo de draft con datos pro acierta poco más que apostar siempre al lado azul, así que sirve para desempatar, no para decidir.
- La sincronización completa del historial tarda por el límite de la API (≈ 100 peticiones cada 2 minutos con una Development Key).
- Solo Windows. Sin firma de código ni actualización automática.

## Desarrollo

Requisitos: Node.js 20+ y Windows.

```bash
npm install
npm start          # abre la app
npm test           # pruebas automáticas (node:test)
npm run dist       # genera el instalador y el portable en dist/
```

Estructura:

```text
main.js, preload.js     proceso principal de Electron y puente seguro (IPC)
src/                    API de Riot, parches, OTP, grabación, cliente de League
renderer/               interfaz (HTML + módulos ES + CSS)
  js/                   vistas y lógica de análisis, draft, planes, equipo...
test/                   pruebas
docs/                   estudio de fuentes y diseño
```

Variables de entorno útiles para pruebas: `RIOT_API_KEY` (clave), `LTA_SHOT=<carpeta>` (capturas de pantalla de cada vista). Nunca subas tu clave al repositorio.

## Aviso legal y fuentes

Premade Analytics no está respaldada por Riot Games y no refleja las opiniones de Riot Games ni de nadie implicado oficialmente en producir o gestionar las propiedades de Riot Games. Riot Games y todas las propiedades asociadas son marcas comerciales o marcas registradas de Riot Games, Inc.

- Datos de partidas y perfiles: [Riot Games API](https://developer.riotgames.com).
- Imágenes, nombres, runas y objetos: Data Dragon; perfiles de campeón: Community Dragon.
- Meta y builds profesionales: [Leaguepedia](https://lol.fandom.com), licencia [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/).
- Tipografías: Inter, Cinzel y Rajdhani (SIL OFL), vía Fontsource.
