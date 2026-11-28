# La «Biblia» de LoL: fase 1 (investigación)

Fecha: 28/11/2026. Estado de partida: v1.0.0 con análisis de partida, hábitos, plan, draft, duelo, meta pro, mapa.

## 0. Qué es realista y qué no

**«Todo el conocimiento posible de LoL» no se puede reunir en una app.** Lo que sí se puede es cubrir *lo que un jugador consulta fuera* (fichas de campeón, parches, meta, teoría de composiciones, análisis propio) con tres tipos de contenido, y marcar siempre de cuál es cada uno:

| Tipo | Ejemplo | Fiabilidad |
|---|---|---|
| **Dato oficial** (se actualiza solo) | Habilidades, estadísticas, objetos, runas, notas de parche | Alta. Viene de Riot |
| **Dato calculado** (de partidas reales) | Meta pro por parche, vuestros hábitos, runas más usadas en alto elo | Depende de la muestra (se muestra el tamaño) |
| **Conocimiento redactado** (teoría) | Qué es una composición de poke o de engage, cómo jugarla y contra qué pierde | Principios generales: **no son datos del parche actual** y se rotulan así |

Lo que **no** se puede prometer: estadísticas de enfrentamientos y runas para cada pareja de campeones con muestra fiable (haría falta cientos de miles de partidas), ni «lo que hacen los OTP» campeón por campeón sin datos. Se ofrece donde hay muestra suficiente y se dice «sin datos» donde no.

## 1. Hallazgo legal crítico (leído en la documentación oficial de Riot)

Fuente: https://developer.riotgames.com/docs/lol (Developer API Policy). Citas literales:

- **«Your API key may not be included in your code, especially if you plan on distributing a binary.»**
- «This key should only be shared with your teammates. If you need to share an API key for your product with teammates, make sure your product is owned by a group in the Developer portal.»
- «You must post the following legal boilerplate to your product in a location that is readily visible to players: [Your Product Name] is not endorsed by Riot Games and does not reflect the views or opinions of Riot Games…»
- «If your product serves players, you must register it with us regardless of whether or not your product uses official documented APIs.»
- Solo se puede usar como propiedad intelectual de Riot el *press kit* y los *datos estáticos del juego* (Data Dragon). Otras imágenes del juego (p. ej. el mapa sacado de una web de terceros) no están en esa lista.
- Juego limpio: «Products may not provide any game-session-specific information that would be previously unknown to the player»; «Apps that dictate player decisions» no se aprueban; sí se puede «highlight decisions that are important and give multiple choices»; «Products cannot identify or analyze players who are deliberately hidden by the game»; no se pueden hacer calculadoras de MMR/ELO ni mostrar win rates de Augments o de objetos de Arena.
- Usos aprobados para claves personales: «Personal sites, school projects». Para producción: «training tools that allow players to view their own match histories and aggregate stats», «game overlays that provide static data available prior to the game», «aggregate player stats (no specific players)».
- API del cliente (LCU, la que lee el champ select): «not officially supported for use with third party applications»; Riot pide avisarles (nota en la aplicación del portal) de qué endpoints se usan.

**Consecuencia directa:** la versión que repartí con la key dentro del `.exe` va contra esa norma. Alternativa permitida: el producto pertenece a un **grupo** en el portal de desarrolladores y cada amigo pega la key en Ajustes (no va dentro del programa).

## 2. Fuentes verificadas

Probadas hoy con peticiones reales:

| Fuente | Qué da | Formato | Notas |
|---|---|---|---|
| **Data Dragon** `ddragon.leagueoflegends.com` | Campeones (habilidades, estadísticas, consejos `allytips`/`enemytips`, tags, dificultad), objetos, runas, hechizos; en `es_ES`; 504 versiones | JSON | Oficial y permitido como «datos estáticos». Los números de habilidades vienen mal en algunos casos (tooltips con `{{ e1 }}`); se actualiza unos días después del parche |
| **Community Dragon** `raw.communitydragon.org` | Lo anterior con más detalle: `playstyleInfo` (daño, aguante, CC, movilidad, utilidad), `tacticalInfo`, `dynamicDescription`, coeficientes, enfriamientos | JSON | No oficial (extraído de los archivos del juego): usar como complemento, no como única base |
| **Notas de parche oficiales** `leagueoflegends.com/es-es/news/...` | Cambios por campeón, objeto, runa y sistema, con «antes ⇒ después» por habilidad; 178 enlaces en el listado; última 26.23 | HTML estructurado dentro de `__NEXT_DATA__` (`h2#patch-champions`, `.patch-change-block`, `h3.change-title`, `h4.change-detail-title`, `<li><strong>…⇒…`) | Sin API ni RSS: se analiza el HTML. Es público; falta verificar condiciones de uso del sitio |
| **Leaguepedia (Cargo)** | Partidas pro con **parche** (`Patch`, `PatchSort`), picks, bans, resultado, jugadores | JSON | Ya integrado. Permite «qué cambió en el meta tras el parche X» |
| **Riot API** (match-v5, league-v4) | Ladder Master+, partidas y timelines (con `SKILL_LEVEL_UP`, compras de objeto, runas) | JSON | Límite de clave de desarrollo: 100 peticiones/2 min. Detalle en el punto 4 |
| **Live Client Data API** `127.0.0.1:2999` | Datos de la partida en curso: tiempo, eventos (kills, objetivos), tus estadísticas | JSON local | **Documentada oficialmente** (Game Client API). Solo en partida |
| **Replay API** | Controlar la cámara al ver una repetición | JSON local | Oficial; hay que activar `EnableReplayApi=1` en `game.cfg` |

**No verificadas** (no las uso como base): Oracle's Elixir (la página de descargas es una aplicación web y no localicé una URL de descarga estable); Lolalytics, u.gg y OP.GG (no tienen API pública y no he comprobado si su uso automatizado está permitido); licencia del wiki de LoL.

## 3. Qué ofrecer en cada sección y de dónde sale

1. **Campeones (enciclopedia):** ficha con habilidades, estadísticas, dificultad, consejos propios y de rival (Data Dragon + Community Dragon), cambios de parche recientes (notas) y vuestra experiencia con él. *Pendiente de datos con muestra:* runas, builds y orden de habilidades más usados en Master+, tomados de partidas reales (sin nombrar jugadores concretos: política de «agregados»).
2. **Parches:** listado de parches, cambios por campeón/objeto/runa, clasificados en subida/bajada/ajuste, con filtro «mis campeones», y cómo se movió el meta pro después (Leaguepedia por parche).
3. **Meta competitivo:** el actual (picks, bans, composiciones, dúos) más la dimensión de parche.
4. **Aprender (teoría):** composiciones (engage, poke/asedio, protect-the-carry, pick/catch, split-push, front-to-back, dive, escalado), cómo jugarlas, contra qué pierden y qué señales buscar en el draft. Fuente: consenso de guías públicas (Mobalytics, Dignitas, Early Game) más lo que vuestros datos confirmen. Se rotula como teoría, no como dato del parche. Resultado previo en este proyecto: con 900 partidas pro, el emparejamiento arquetipo-contra-arquetipo **no mejoró** la predicción (54,7 %), así que las lecciones son criterio de juego, no un oráculo.
5. **Entrenar:** Coach, Plan (hábitos medibles), Draft avanzado, Duelo, con **notas** en cada objetivo/partida.
6. **Analizar:** partidas (diagnóstico), jugadores (hábitos), mapa, progreso, sinergias, macro.
7. **Grabaciones:** ver el punto 5.

## 4. Límites de datos (cuentas)

Con la clave de desarrollo: 100 peticiones cada 2 minutos ≈ 50/min. Una partida cuesta 1 petición y su timeline otra. Mil partidas con timeline ≈ 40 minutos de descarga continua. Para estadísticas de enfrentamientos fiables por pareja de campeones (≥ 100 partidas por pareja) hacen falta cientos de miles. Por tanto: **runas/builds/orden de habilidades por campeón** sí son viables para los campeones más jugados; **por matchup** solo para parejas muy comunes y con aviso de muestra. Una clave de producción (aprobación de Riot) multiplicaría el límite, pero exige un producto «casi terminado» y pensado para jugadores.

## 5. Grabación de partidas (diseño)

- **Captura:** `desktopCapturer` de Electron + `MediaRecorder` (WebM) guardando en la carpeta que elija el usuario. Ajustes: resolución, FPS, bitrate, carpeta, borrado automático. Orden de magnitud: a 3 Mb/s, una partida de 35 min ≈ 800 MB.
- **Inicio/fin automáticos:** sondear la Live Client Data API (solo responde en partida).
- **Minutos importantes:** esa API da eventos con tiempo de juego (kills, dragones, barones, torres) y los guardamos como marcadores. Al acabar, se completan con la timeline de Riot (diagnóstico propio: peleas perdidas, muertes sin visión…).
- **Reproductor:** vídeo con marcadores, saltos al minuto, notas por marcador, y enlace al análisis de esa partida.
- **No verificado:** que la captura de pantalla funcione con el anti-trampas de Riot en tu equipo. Se prueba en cuanto esté implementado; no se puede comprobar sin una partida abierta.
- Política: grabar tu propia pantalla no está tratado en las normas de desarrollo que leí; no se muestra nada de la partida *durante* ella, solo se guarda.

## 6. Arquitectura de información propuesta

```
Inicio            Para ti (foco personal) · Resumen del equipo
Entrenar          Coach · Plan · Draft (asesor + sugerencias + cambios de rol) · Duelo contra IA · Notas
Analizar          Partidas · Jugadores y hábitos · Mapa · Progreso · Sinergias · Macro · Grabaciones
Meta              Meta pro · Parches
Campeones         Tus campeones · Enciclopedia
Aprender          Composiciones · (Glosario)
Ajustes
```

## 7. Fases

| Fase | Contenido | «Hecho» cuando |
|---|---|---|
| **A (esta entrega)** | Navegación por secciones y subsecciones; sección **Parches** (analizador de notas + «mis campeones»); **Aprender → Composiciones** | Las 14 pestañas actuales siguen funcionando bajo la nueva estructura; los parches se leen offline desde caché; tests del analizador con una página real guardada |
| B | **Enciclopedia de campeones** (Data Dragon + Community Dragon + parches + vuestros datos) | Ficha completa de cualquier campeón en español |
| C | **Grabaciones** (captura, marcadores, reproductor, notas) | Una partida real grabada y revisada con sus marcadores |
| D | **Datos de alto elo**: runas, builds, orden de habilidades por campeón; meta por parche | Muestra y fecha visibles; «sin datos» donde no haya |
| E | Draft avanzado «en vivo» (champ select) con la política resuelta | Decisión sobre LCU tomada (registro en el portal) |
| F | Notas en entrenamientos y cuaderno de partida | Notas enlazadas a objetivos, partidas y marcadores |

## 8. Decisiones necesarias

1. **La clave dentro del `.exe`**: pasar al modelo permitido (grupo en el portal y cada amigo la pega en Ajustes) o asumir el incumplimiento.
2. ¿Se registra la app en el portal de desarrolladores (aunque sea personal)? Cambia lo que se puede hacer con el LCU y es requisito si «sirve a jugadores».
3. Mapa real de fondo: es una imagen de una web de terceros; la norma solo admite el *press kit* y datos estáticos de Riot.

## 9. Estado de las fases (actualizado el 28/11/2026)

| Fase | Estado | Notas |
|---|---|---|
| A. Navegación por secciones, Parches, Aprender | **Hecha** | 7 secciones; Parches con meta pro por parche |
| B. Enciclopedia de campeones | **Hecha (v1)** | Ficha oficial + consejos + meta pro + vuestra experiencia + historial de parches. Faltan runas/builds de alto elo (fase D) |
| C. Grabaciones | **Hecha (v1)** | Captura verificada con la ventana de la propia app (contenido real, salto de tiempo, duración corregida). **No verificada con una partida real ni con el antitrampas de Riot** |
| D. Runas, hechizos y objetos | **Hecha con datos pro** | Leaguepedia (CC BY-SA 3.0): por campeón, posición y rival, de profesionales. **No** son datos de solo queue ni de OTP. Leaguepedia limita las peticiones: la descarga inicial de 6 meses tarda varios minutos (reanudable; luego incremental) |
| D2. Alto elo de solo queue / OTP reales | **Sin hacer** | No existe una web de OTP utilizable (otp.lol es una tienda); Lolalytics, u.gg y OP.GG no tienen API pública y no he verificado que permitan su uso. La vía permitida es muestrear el ladder Master+ con la API de Riot (≈50 peticiones/min) |
| E. Draft en vivo (champ select) | **Parcial** | Lectura del champ select hecha (opcional, desactivada); falta resolver la política del LCU (registro en el portal) |
| F. Notas | **Hecha** | Cuaderno + notas en objetivos, partidas y grabaciones |

Pendientes de decisión: la key dentro del `.exe` (la política de Riot lo prohíbe expresamente) y el registro de la app en el portal de desarrolladores.
