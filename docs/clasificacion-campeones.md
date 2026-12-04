# Clasificación táctica de campeones

Versión: revisión 3 · parche 16.23. Para corregir un campeón, edita su fila en `renderer/js/champroles.js`.

Hay cuatro capas independientes:

1. **Arquetipo:** etiquetas de Riot (Data Dragon 16.23.1).
2. **Funciones tácticas:** juicio de juego escrito a mano, en cuatro niveles. **No es un dato de Riot** y está pendiente de que lo revise alguien campeón a campeón.
3. **Perfil numérico:** daño/aguante/control/movilidad/utilidad (0–3), de los datos del cliente publicados por Community Dragon (`playstyleInfo`), descargados para 16.23.1. Solo describe; no asigna funciones.
4. **Perfil estratégico:** teamfight, wombo-combo, skirmish y afinidades de composición. Es una valoración táctica propia, no una etiqueta oficial de Riot.

En el analizador una función principal cuenta 1, una secundaria 0,5 y una condicionada 0,25. Enchanters (para «proteger al carry»): janna, lulu, soraka, sona, nami, yuumi, karma, milio, renata, ivern, seraphine.

## Cómo leer el perfil estratégico

Los niveles son los mismos que en funciones tácticas: **Principal**, **Secundaria**, **Condicional** o **No**.
- **Teamfight:** valor que aporta en peleas grupales 5v5: daño en área, control, frontline, protección, escalado o impacto sostenido. No significa simplemente “tiene una definitiva en área”.
- **Wombo-combo:** capacidad de encadenar su definitiva/habilidades con el control o daño de aliados para crear una combinación coordinada. Se valora el potencial de combo, no solo el daño propio.
- **Skirmish:** rendimiento en peleas pequeñas y móviles (2v2/3v3), escaramuzas y duelos alrededor del mapa.
- **Afinidad de composición:** estilos con los que el campeón suele encajar: Pick, Poke/asedio, Dive, Protect the carry, Split push, Front-to-back, Teamfight/AoE y Control de objetivos. No son funciones exclusivas: un campeón puede encajar en varias.

**Criterio:** “Principal” significa que es una parte central y repetible del plan de juego; “Secundaria” que aporta valor pero no define el plan; “Condicional” que depende de aliados, definitiva, draft, posición o situación; “No” que no es una especialización útil para el analizador.

## Funciones (campeones que la tienen como principal)

| Función | Definición | Nº | Campeones |
|---|---|---|---|
| Engage | Inicia una pelea de forma fiable o fuerza el comienzo del combate. | 35 | Amumu, Briar, Fiddlesticks, Galio, Gragas, Hecarim, Jarvan IV, Kennen, Kled, Leona, Lissandra, Malphite, Maokai, Nautilus, Neeko, Nunu y Willump, Ornn, Pantheon, Pyke, Rakan, Rammus, Rek'Sai, Rell, Sejuani, Sett, Sion, Skarner, Thresh, Twisted Fate, Vi, Volibear, Wukong, Xin Zhao, Yone, Zac |
| Follow-up | Sigue una iniciación aliada y añade control o daño. | 29 | Annie, Aurora, Fiddlesticks, Galio, Gnar, Gragas, Jhin, Karthus, Katarina, Kennen, Lillia, Malphite, Miss Fortune, Neeko, Orianna, Ornn, Qiyana, Renata Glasc, Rumble, Samira, Sejuani, Seraphine, Sett, Sylas, Twitch, Vex, Vladimir, Wukong, Yasuo |
| Disengage | Dificulta que el rival entre o permite romper una pelea. | 8 | Alistar, Braum, Gragas, Janna, K'Sante, Lulu, Poppy, Zilean |
| Peel | Protege a un aliado concreto con control, mitigación, curas, desplazamiento o salvamento. | 21 | Alistar, Braum, Galio, Ivern, Janna, Karma, Lulu, Milio, Morgana, Nami, Poppy, Rakan, Renata Glasc, Shen, Sona, Soraka, Tahm Kench, Taric, Thresh, Yuumi, Zilean |
| Frontline | Ocupa espacio delante del equipo y soporta presión en la pelea. | 38 | Aatrox, Alistar, Amumu, Braum, Cho'Gath, Darius, Dr. Mundo, Garen, Gnar, Illaoi, K'Sante, Leona, Malphite, Maokai, Mordekaiser, Nasus, Nautilus, Nunu y Willump, Olaf, Ornn, Poppy, Rammus, Rell, Renekton, Sejuani, Sett, Shen, Singed, Sion, Skarner, Swain, Tahm Kench, Trundle, Udyr, Urgot, Volibear, Xin Zhao, Zac |
| Dive | Alcanza la retaguardia enemiga y amenaza a sus carries. | 39 | Akali, Ambessa, Bel'Veth, Briar, Camille, Diana, Ekko, Evelynn, Fizz, Hecarim, Irelia, Jarvan IV, Kassadin, Kayn, Kled, Lee Sin, Naafiri, Nilah, Nocturne, Olaf, Pantheon, Rek'Sai, Renekton, Rengar, Riven, Samira, Shyvana, Sylas, Talon, Vi, Viego, Volibear, Warwick, Wukong, Xin Zhao, Yasuo, Yone, Zac, Zed |
| Pick | Aísla, atrapa o elimina objetivos antes de la pelea completa. | 36 | Ahri, Akshan, Bardo, Blitzcrank, Camille, Cho'Gath, Elise, Evelynn, Fizz, Kha'Zix, LeBlanc, Lee Sin, Lissandra, Lux, Malzahar, Mordekaiser, Morgana, Naafiri, Nautilus, Nocturne, Pantheon, Pyke, Qiyana, Quinn, Rek'Sai, Rengar, Shaco, Skarner, Taliyah, Talon, Thresh, Twisted Fate, Vi, Warwick, Zed, Zoe |
| Poke | Desgasta desde distancia segura antes de comprometerse. | 21 | Anivia, Brand, Caitlyn, Corki, Ezreal, Hwei, Jayce, Jhin, Karma, Lux, Mel, Miss Fortune, Nidalee, Senna, Smolder, Varus, Vel'Koz, Xerath, Ziggs, Zoe, Zyra |
| Asedio | Ayuda a presionar estructuras y a atacarlas o defenderlas. | 13 | Azir, Caitlyn, Heimerdinger, Jayce, Jinx, Kog'Maw, Malzahar, Sivir, Tristana, Viktor, Xerath, Yorick, Ziggs |
| DPS sostenido | Su daño constante en peleas largas es parte central de su función. | 49 | Akshan, Aphelios, Ashe, Aurelion Sol, Azir, Bel'Veth, Caitlyn, Cassiopeia, Darius, Draven, Ezreal, Fiora, Graves, Gwen, Jax, Jinx, Kai'Sa, Kalista, Karthus, Kayle, Kindred, Kog'Maw, Lillia, Lucian, Maestro Yi, Miss Fortune, Mordekaiser, Nilah, Olaf, Rumble, Ryze, Senna, Shyvana, Sivir, Smolder, Swain, Tristana, Tryndamere, Twitch, Udyr, Urgot, Varus, Vayne, Viego, Xayah, Yasuo, Yone, Yunara, Zeri |
| Burst | Concentra mucho daño en una ventana corta. | 42 | Ahri, Akali, Ambessa, Annie, Aurora, Brand, Corki, Diana, Draven, Ekko, Elise, Evelynn, Fizz, Graves, Jhin, Kai'Sa, Kassadin, Katarina, Kayn, Kha'Zix, LeBlanc, Lucian, Lux, Mel, Naafiri, Neeko, Nidalee, Qiyana, Rengar, Riven, Samira, Sylas, Syndra, Talon, Tristana, Veigar, Vel'Koz, Vex, Viktor, Vladimir, Zed, Zoe |
| Split push | Presiona una línea lateral con amenaza real sobre estructuras o en duelos. | 19 | Camille, Fiora, Gangplank, Garen, Gwen, Illaoi, Irelia, Jax, Maestro Yi, Nasus, Quinn, Riven, Ryze, Shaco, Sion, Teemo, Trundle, Tryndamere, Yorick |
| Control de zona | Limita espacios, accesos o rutas. | 25 | Anivia, Aurelion Sol, Azir, Brand, Caitlyn, Cassiopeia, Fiddlesticks, Gangplank, Heimerdinger, Hwei, Illaoi, Kennen, Lissandra, Malzahar, Maokai, Morgana, Orianna, Rumble, Singed, Taliyah, Teemo, Veigar, Viktor, Ziggs, Zyra |
| Sustain | Aporta curación, regeneración o capacidad de seguir en combate. | 14 | Aatrox, Dr. Mundo, Ivern, Milio, Nami, Senna, Seraphine, Sona, Soraka, Swain, Taric, Vladimir, Warwick, Yuumi |
| Utilidad | Herramientas de equipo que no son daño: visión, velocidad, escudos, resurrección… | 24 | Ashe, Bardo, Ivern, Janna, Kalista, Karma, Kayle, Lulu, Milio, Nami, Orianna, Rakan, Renata Glasc, Senna, Seraphine, Shen, Sivir, Sona, Soraka, Taliyah, Taric, Twisted Fate, Yuumi, Zilean |


## Reglas para el analizador estratégico

- **Wombo-combo es un sistema de sinergias, no una función que se suma.** Una combinación necesita quien la prepare (levantar, inmovilizar o agrupar), otro que la ejecute sobre eso y daño posterior. Las preparaciones, ejecuciones y parejas de sinergia directa están en `renderer/js/wombo.js`. Se muestra como «claro», «de tres», «posible» o «sin wombo-combo». Los preparadores se contrastaron con las descripciones oficiales de las habilidades (auditoría del 4-12-2026). (Sustituye al umbral por puntos de la revisión 3.)
- **Teamfight y Skirmish:** se muestran por equipo en el informe previo como suma ponderada de niveles (Principal = 1; Secundaria = 0,5; Condicional = 0,25). Es afinidad estimada, no una predicción.
- **Coherencia entre funciones y afinidades:** una función Principal normalmente debe reflejarse en la afinidad equivalente cuando la relación sea directa; las excepciones se explican en Notas.
- **Afinidades no excluyentes:** un campeón puede tener varias; «Sin especialización marcada» solo cuando ninguna encaje de forma relevante.

## Auditoría y límites de esta revisión

- La tabla campeón a campeón conserva los arquetipos y perfiles numéricos de la fuente; no se han inventado puntuaciones. El valor de Ezreal queda señalado para cotejo, no reemplazado por cifras supuestas.
- Se han corregido errores claros debatidos: Alistar, Nunu y Willump, Aatrox, Evelynn, Xayah, Kassadin, Elise, Caitlyn, Vex, Ziggs, Graves, Taric y Yuumi.
- **Locke y Zaahen no se eliminan por intuición.** La lista de campeones debe validarse contra el `champion.json` de la misma versión 16.23.1 y los IDs de `champroles.js`; un nombre nuevo o una clave distinta no se puede descartar solo por no reconocerlo.
- Las nuevas valoraciones estratégicas son una primera propuesta de diseño para revisión humana. No son datos oficiales ni un tier list, y pueden variar por parche, rol, build y coordinación.
- Antes de publicar, recalcular automáticamente los recuentos de la tabla “Funciones” desde las filas canónicas de `renderer/js/champroles.js`; no mantener números escritos a mano.
## Campeón a campeón

| Campeón | Arquetipo (Riot) | Principales | Secundarias | Condicionadas | Perfil D/A/C/M/U | Teamfight | Wombo-combo | Skirmish | Afinidad de composición | Notas |
|---|---|---|---|---|---|---|---|---|---|---|
| Aatrox | Luchador | Frontline, Sustain | Follow-up, Dive, DPS sostenido | Engage, Split push | 3/3/2/2/2 | Principal | No | Secundaria | Front-to-back | Frontline puede variar por composición/build; sustain propio es una función central. |
| Ahri | Mago, Asesino | Pick, Burst | Follow-up, Poke, Dive | Disengage | 3/1/2/3/1 | No | No | Secundaria | Pick |  |
| Akali | Asesino | Dive, Burst | Pick, Follow-up | Split push | 3/1/1/3/1 | Secundaria | No | Principal | Dive |  |
| Akshan | Tirador, Asesino | DPS sostenido, Pick | Burst, Poke, Dive | Split push, Utilidad | 3/1/1/3/2 | Secundaria | No | Principal | Pick |  |
| Alistar | Tanque, Soporte | Frontline, Peel, Disengage | Follow-up, Engage | — | 1/3/3/1/2 | Principal | Secundaria | No | Protect the carry | Disengage y Peel son sus aportaciones principales; W+Q permite iniciar, pero el Engage se considera secundario por depender de encontrar una ventana adecuada. |
| Ambessa | Luchador, Asesino | Dive, Burst | Follow-up, DPS sostenido | Frontline, Split push | 3/2/1/3/1 | Secundaria | No | Principal | Dive |  |
| Amumu | Tanque, Soporte | Engage, Frontline | Follow-up, Control de zona | Peel | 2/3/3/1/1 | Principal | Principal | No | Teamfight / AoE, Control de objetivos |  |
| Anivia | Mago | Control de zona, Poke | Asedio, Disengage | Follow-up, Burst | 3/1/3/1/2 | Principal | No | No | Poke / asedio, Control de objetivos |  |
| Annie | Mago, Soporte | Burst, Follow-up | Engage, Pick | Control de zona | 3/1/3/1/2 | Principal | Secundaria | No | Teamfight / AoE |  |
| Aphelios | Tirador | DPS sostenido | Follow-up, Control de zona, Asedio | — | 3/1/2/1/1 | Principal | No | Secundaria | Front-to-back |  |
| Ashe | Tirador, Soporte | DPS sostenido, Utilidad | Pick, Poke, Control de zona | Engage | 2/1/3/1/2 | Principal | No | No | Front-to-back |  |
| Aurelion Sol | Mago | DPS sostenido, Control de zona | Poke, Asedio, Follow-up | — | 3/1/2/2/1 | Principal | No | No | Sin especialización marcada |  |
| Aurora | Mago, Asesino | Burst, Follow-up | Control de zona, Poke, Dive | Disengage | 3/1/2/3/1 | No | No | No | Sin especialización marcada |  |
| Azir | Mago, Tirador | DPS sostenido, Asedio, Control de zona | Poke, Disengage, Follow-up | Engage | 3/1/2/2/1 | Principal | Secundaria | No | Poke / asedio, Front-to-back, Control de objetivos |  |
| Bardo | Soporte, Mago | Utilidad, Pick | Peel, Engage, Disengage | Control de zona, Sustain | 1/1/3/2/3 | No | No | No | Pick |  |
| Bel'Veth | Luchador | DPS sostenido, Dive | Asedio, Split push | Follow-up | 3/1/2/3/1 | Secundaria | No | No | Dive |  |
| Blitzcrank | Tanque, Soporte | Pick | Engage, Disengage | Frontline, Peel | 1/2/3/1/1 | Secundaria | No | No | Pick |  |
| Brand | Mago, Soporte | Burst, Poke, Control de zona | Follow-up, DPS sostenido | — | 3/1/2/1/1 | Principal | No | No | Control de objetivos |  |
| Braum | Tanque, Soporte | Peel, Disengage, Frontline | Follow-up | Engage | 1/2/3/1/2 | Principal | Condicional | No | Protect the carry, Front-to-back |  |
| Briar | Luchador, Asesino | Dive, Engage | DPS sostenido, Sustain, Follow-up | Frontline | 2/2/3/3/1 | Principal | No | Secundaria | Dive |  |
| Caitlyn | Tirador | DPS sostenido, Asedio, Poke, Control de zona | Pick | — | 3/1/2/2/1 | Secundaria | No | No | Poke / asedio, Front-to-back | No es iniciadora general; destaca por rango, trampas, poke y asedio. |
| Camille | Luchador, Asesino | Dive, Pick, Split push | Engage, Burst | Follow-up | 3/2/2/3/1 | Secundaria | No | Principal | Pick, Dive, Split push |  |
| Cassiopeia | Mago | DPS sostenido, Control de zona | Disengage, Follow-up | Burst | 3/1/3/1/1 | Principal | No | No | Front-to-back |  |
| Cho'Gath | Tanque, Mago | Frontline, Pick | Follow-up, Control de zona, Disengage | Burst, Asedio | 2/3/2/1/1 | Principal | No | No | Pick |  |
| Corki | Tirador, Mago | Poke, Burst | DPS sostenido, Asedio | Dive | 3/1/1/2/1 | Secundaria | No | Secundaria | Poke / asedio |  |
| Darius | Luchador, Tanque | Frontline, DPS sostenido | Follow-up | Split push, Pick, Burst | 3/2/2/1/1 | Principal | No | Secundaria | Sin especialización marcada |  |
| Diana | Luchador, Asesino | Dive, Burst | Follow-up, Engage | Frontline | 3/2/2/2/1 | Principal | Secundaria | Secundaria | Dive |  |
| Dr. Mundo | Tanque, Luchador | Frontline, Sustain | Split push | Follow-up | 2/3/1/1/1 | Secundaria | No | No | Sin especialización marcada |  |
| Draven | Tirador | DPS sostenido, Burst | Asedio | Pick | 3/1/1/2/1 | Secundaria | No | Secundaria | Sin especialización marcada |  |
| Ekko | Asesino, Mago | Dive, Burst | Follow-up, Control de zona, Pick | Disengage | 3/2/2/3/1 | Secundaria | No | Principal | Dive |  |
| Elise | Asesino, Mago | Pick, Burst | Dive, Follow-up | — | 2/2/2/2/1 | Secundaria | No | Principal | Pick | Eliminar Frontline como función general. |
| Evelynn | Asesino, Mago | Pick, Burst, Dive | — | Follow-up | 2/2/1/2/2 | Secundaria | No | Principal | Pick, Dive | No es frontline ni peel/protectora por función habitual. |
| Ezreal | Tirador, Mago | Poke, DPS sostenido | Burst | Pick, Asedio | 1/1/1/1/1 | Secundaria | No | Secundaria | Poke / asedio | Movilidad es una dimensión del perfil, no una función táctica. El perfil numérico 1/1/1/1/1 requiere cotejo con la fuente original; no se corrigen cifras sin validar el dato. |
| Fiddlesticks | Mago, Soporte | Engage, Follow-up, Control de zona | Burst, Pick | Utilidad | 3/1/3/1/1 | Principal | Principal | No | Teamfight / AoE, Control de objetivos |  |
| Fiora | Luchador, Asesino | Split push, DPS sostenido | Dive | Burst, Sustain | 3/2/2/2/2 | Secundaria | No | Principal | Split push |  |
| Fizz | Asesino, Luchador | Dive, Burst, Pick | Follow-up | Disengage | 3/1/2/3/1 | Secundaria | No | Principal | Pick, Dive |  |
| Galio | Tanque, Mago | Follow-up, Peel, Engage | Frontline, Control de zona, Disengage | Burst | 2/3/3/2/1 | Principal | Secundaria | No | Protect the carry, Teamfight / AoE |  |
| Gangplank | Luchador | Split push, Control de zona | Poke, Burst, Utilidad | Asedio, Follow-up | 3/1/1/1/2 | Secundaria | No | Secundaria | Split push |  |
| Garen | Luchador, Tanque | Frontline, Split push | Burst, Dive | Follow-up | 2/3/1/1/1 | Secundaria | No | Secundaria | Split push |  |
| Gnar | Luchador, Tanque | Follow-up, Frontline | Engage, Poke, Split push | Disengage, Control de zona | 2/3/2/2/1 | Principal | No | No | Teamfight / AoE |  |
| Gragas | Luchador, Mago | Disengage, Engage, Follow-up | Frontline, Burst, Control de zona | Pick, Peel | 2/3/3/2/1 | Principal | Secundaria | No | Teamfight / AoE |  |
| Graves | Tirador | DPS sostenido, Burst | Poke, Dive | Frontline, Split push | 3/2/1/2/2 | Secundaria | No | Principal | Sin especialización marcada | Frontline depende mucho de posición, build y contexto; no es una función universal. |
| Gwen | Luchador | DPS sostenido, Split push | Dive, Follow-up | Frontline | 3/2/1/3/1 | Secundaria | No | Principal | Split push |  |
| Hecarim | Luchador, Tanque | Engage, Dive | Follow-up, Frontline | Burst | 2/2/2/2/1 | Principal | Condicional | Secundaria | Dive |  |
| Heimerdinger | Mago, Soporte | Asedio, Control de zona | Split push, Poke, Disengage | Follow-up | 3/1/2/1/2 | Secundaria | No | No | Control de objetivos |  |
| Hwei | Mago, Soporte | Poke, Control de zona | Burst, Follow-up, Asedio | Disengage, Pick, Peel | 3/1/3/1/2 | Principal | No | No | Poke / asedio |  |
| Illaoi | Luchador, Tanque | Split push, Frontline, Control de zona | DPS sostenido | Follow-up | 3/2/1/1/1 | Principal | No | No | Split push |  |
| Irelia | Luchador, Asesino | Dive, Split push | DPS sostenido, Follow-up | Engage, Burst | 2/2/2/3/2 | Secundaria | No | Principal | Dive, Split push |  |
| Ivern | Soporte, Mago | Peel, Utilidad, Sustain | Disengage, Control de zona | Engage, Follow-up | 1/1/3/2/3 | Secundaria | No | No | Protect the carry, Control de objetivos |  |
| Janna | Soporte, Mago | Peel, Disengage, Utilidad | Sustain | Engage | 1/1/3/1/3 | Secundaria | No | No | Protect the carry |  |
| Jarvan IV | Luchador, Tanque | Engage, Dive | Follow-up, Frontline, Control de zona | Pick, Peel | 2/2/2/2/2 | Principal | Secundaria | No | Dive |  |
| Jax | Luchador | Split push, DPS sostenido | Dive, Follow-up | Frontline, Engage | 3/2/2/2/1 | Secundaria | No | Principal | Split push |  |
| Jayce | Luchador, Tirador | Poke, Asedio | Burst, Split push | Disengage | 3/1/1/2/2 | Secundaria | No | Principal | Poke / asedio, Control de objetivos |  |
| Jhin | Tirador, Mago | Poke, Follow-up, Burst | Asedio, Pick, Control de zona | Utilidad | 3/1/2/1/1 | Secundaria | Condicional | Secundaria | Poke / asedio |  |
| Jinx | Tirador | DPS sostenido, Asedio | Follow-up, Poke, Control de zona | — | 3/1/2/1/1 | Principal | No | No | Front-to-back |  |
| K'Sante | Tanque, Luchador | Frontline, Disengage | Peel, Engage, Pick | Follow-up, Dive | 2/3/3/2/2 | Secundaria | No | Principal | Front-to-back, Teamfight / AoE |  |
| Kai'Sa | Tirador, Mago | DPS sostenido, Burst | Dive, Follow-up | Pick | 3/1/0/3/1 | Secundaria | No | Secundaria | Front-to-back, Dive |  |
| Kalista | Tirador | DPS sostenido, Utilidad | Peel, Engage, Asedio | Dive | 3/1/1/3/2 | Secundaria | No | Secundaria | Sin especialización marcada |  |
| Karma | Mago, Soporte | Poke, Peel, Utilidad | Disengage, Sustain | Engage | 2/1/2/1/2 | Secundaria | No | No | Poke / asedio, Protect the carry |  |
| Karthus | Mago | DPS sostenido, Follow-up | Burst, Control de zona | Poke | 3/1/1/1/2 | Principal | Condicional | No | Control de objetivos |  |
| Kassadin | Asesino, Mago | Dive, Burst | Pick, Split push | Follow-up | 3/2/1/3/1 | Secundaria | No | Principal | Dive | Eliminar Frontline: su perfil es acceso a retaguardia y burst. |
| Katarina | Asesino, Mago | Burst, Follow-up | Dive | Pick | 3/1/1/3/1 | Secundaria | No | Secundaria | Sin especialización marcada |  |
| Kayle | Tirador, Mago | DPS sostenido, Utilidad | Asedio, Split push | Peel | 3/1/1/1/3 | Secundaria | No | No | Front-to-back |  |
| Kayn | Luchador, Asesino | Dive, Burst | Pick, Follow-up | Frontline, Sustain | 3/1/1/3/1 | Secundaria | No | Principal | Dive |  |
| Kennen | Mago | Engage, Follow-up, Control de zona | Burst, Poke | Dive | 3/1/3/1/1 | Principal | Principal | No | Teamfight / AoE |  |
| Kha'Zix | Asesino | Pick, Burst | Dive | Follow-up | 3/1/1/2/1 | No | No | Principal | Pick |  |
| Kindred | Tirador | DPS sostenido | Utilidad, Pick | Peel, Dive | 3/1/2/3/2 | No | No | Principal | Front-to-back |  |
| Kled | Luchador | Engage, Dive | Follow-up, Frontline, Split push | Burst | 3/2/1/3/1 | Secundaria | No | Secundaria | Dive |  |
| Kog'Maw | Tirador, Mago | DPS sostenido, Asedio | Poke | — | 3/1/1/1/1 | Principal | No | No | Poke / asedio, Front-to-back |  |
| LeBlanc | Asesino, Mago | Burst, Pick | Dive, Poke | Disengage | 3/1/2/3/1 | No | No | No | Pick |  |
| Lee Sin | Luchador, Asesino | Pick, Dive | Engage, Disengage, Follow-up | Peel, Burst | 3/2/2/3/1 | Secundaria | No | Principal | Pick, Dive |  |
| Leona | Tanque, Soporte | Engage, Frontline | Pick, Follow-up | Peel | 1/3/3/1/1 | Principal | Condicional | No | Teamfight / AoE |  |
| Lillia | Luchador, Mago | DPS sostenido, Follow-up | Disengage, Poke, Control de zona | Engage | 3/1/2/2/2 | Principal | Secundaria | No | Teamfight / AoE |  |
| Lissandra | Mago | Engage, Control de zona, Pick | Follow-up, Burst, Disengage | Peel | 3/1/3/2/1 | Principal | Secundaria | No | Pick |  |
| Locke | Asesino, Mago | — | — | — | 3/2/1/3/1 | No | No | No | Sin especialización marcada |  |
| Lucian | Tirador, Asesino | DPS sostenido, Burst | — | Dive, Pick | 3/1/1/3/1 | Secundaria | No | Principal | Sin especialización marcada |  |
| Lulu | Soporte, Mago | Peel, Utilidad, Disengage | Sustain | Engage, Follow-up | 2/1/2/1/3 | Secundaria | No | No | Protect the carry, Front-to-back |  |
| Lux | Mago, Soporte | Poke, Burst, Pick | Control de zona, Peel, Asedio | Disengage, Utilidad | 3/1/2/1/2 | Secundaria | No | No | Pick, Poke / asedio |  |
| Maestro Yi | Luchador, Asesino | DPS sostenido, Split push | Dive | Follow-up | 3/1/1/2/1 | No | No | Principal | Split push |  |
| Malphite | Tanque, Mago | Engage, Frontline, Follow-up | Burst | Disengage | 1/3/3/1/1 | Principal | Principal | No | Teamfight / AoE |  |
| Malzahar | Mago | Pick, Control de zona, Asedio | Burst, Follow-up, DPS sostenido | Peel | 3/1/3/1/2 | No | No | No | Pick |  |
| Maokai | Tanque, Soporte | Engage, Control de zona, Frontline | Peel, Disengage, Pick | Sustain, Follow-up | 1/3/3/1/2 | Principal | Secundaria | No | Teamfight / AoE, Control de objetivos |  |
| Mel | Mago, Soporte | Poke, Burst | Follow-up, Disengage | Asedio | 3/1/2/1/1 | Secundaria | No | No | Poke / asedio |  |
| Milio | Soporte, Mago | Peel, Utilidad, Sustain | Disengage | — | 1/1/2/1/3 | Secundaria | No | No | Protect the carry, Front-to-back |  |
| Miss Fortune | Tirador, Mago | Follow-up, DPS sostenido, Poke | Control de zona, Burst | Asedio | 3/1/1/1/1 | Principal | Principal | No | Poke / asedio, Teamfight / AoE |  |
| Mordekaiser | Luchador, Mago | DPS sostenido, Pick, Frontline | Split push, Follow-up | Dive | 3/2/1/1/2 | Principal | No | No | Pick |  |
| Morgana | Soporte, Mago | Pick, Peel, Control de zona | Follow-up, Disengage, Utilidad | Engage | 2/1/3/1/2 | Principal | Condicional | No | Pick, Protect the carry |  |
| Naafiri | Asesino, Luchador | Dive, Burst, Pick | — | Follow-up, Split push | 3/1/1/3/1 | Secundaria | No | Principal | Pick, Dive |  |
| Nami | Soporte, Mago | Peel, Sustain, Utilidad | Engage, Disengage, Poke | Follow-up, Pick | 1/1/3/1/2 | Principal | Secundaria | No | Protect the carry |  |
| Nasus | Luchador, Tanque | Split push, Frontline | Asedio | Follow-up, Peel, DPS sostenido | 2/3/2/1/1 | Secundaria | No | No | Split push |  |
| Nautilus | Tanque, Soporte | Engage, Pick, Frontline | Follow-up, Peel | Disengage | 1/3/3/1/1 | Principal | Secundaria | No | Pick |  |
| Neeko | Mago, Soporte | Engage, Burst, Follow-up | Control de zona, Pick | Utilidad | 3/1/3/1/1 | Principal | Principal | No | Teamfight / AoE |  |
| Nidalee | Asesino, Mago | Poke, Burst | Pick, Sustain | Split push, Dive | 3/1/1/3/2 | Secundaria | No | Principal | Poke / asedio |  |
| Nilah | Luchador, Asesino | DPS sostenido, Dive | Follow-up, Utilidad | Peel | 3/1/1/3/2 | Secundaria | No | Principal | Dive |  |
| Nocturne | Luchador, Asesino | Dive, Pick | Engage, Utilidad, Burst | Split push | 3/1/2/2/2 | Secundaria | Condicional | No | Pick, Dive |  |
| Nunu y Willump | Tanque, Mago | Frontline, Engage | Follow-up, Control de zona, Utilidad | Peel, Sustain | 1/3/2/1/2 | Principal | Secundaria | No | Control de objetivos | Quitar Poke: su identidad es engage, frontline y control de objetivos; la bola de nieve no lo convierte en especialista de poke. |
| Olaf | Luchador, Tanque | Dive, DPS sostenido, Frontline | Split push | Follow-up, Sustain | 2/2/2/1/1 | Secundaria | No | Secundaria | Dive |  |
| Orianna | Mago, Soporte | Control de zona, Follow-up, Utilidad | Poke, Engage, DPS sostenido | Peel, Burst, Disengage | 2/1/2/1/2 | Principal | Principal | No | Front-to-back, Teamfight / AoE, Control de objetivos |  |
| Ornn | Tanque | Engage, Frontline, Follow-up | Utilidad, Control de zona | Peel, Disengage | 1/3/3/1/2 | Principal | Secundaria | No | Teamfight / AoE |  |
| Pantheon | Luchador, Asesino | Pick, Dive, Engage | Burst, Follow-up | Split push | 3/2/2/2/1 | Secundaria | No | Principal | Pick, Dive |  |
| Poppy | Tanque, Luchador | Disengage, Frontline, Peel | Engage, Follow-up, Control de zona | Pick | 2/3/3/2/1 | Principal | Condicional | No | Protect the carry |  |
| Pyke | Soporte, Asesino | Pick, Engage | Burst, Dive, Utilidad | Disengage | 2/1/3/3/1 | Secundaria | No | No | Pick |  |
| Qiyana | Asesino | Burst, Pick, Follow-up | Dive, Control de zona | Engage | 3/1/2/2/1 | No | No | Principal | Pick |  |
| Quinn | Tirador, Asesino | Split push, Pick | DPS sostenido, Burst, Utilidad | Disengage, Dive | 3/1/2/3/1 | Secundaria | No | Principal | Pick, Split push |  |
| Rakan | Soporte | Engage, Peel, Utilidad | Follow-up, Disengage, Sustain | Frontline | 1/2/3/3/3 | Principal | Secundaria | No | Protect the carry |  |
| Rammus | Tanque | Engage, Frontline | Pick | Follow-up, Disengage, Peel | 2/3/3/2/1 | Secundaria | Condicional | No | Sin especialización marcada |  |
| Rek'Sai | Luchador, Tanque | Pick, Dive, Engage | Burst, Follow-up | Frontline, Utilidad | 2/2/2/2/2 | Secundaria | No | Principal | Pick, Dive |  |
| Rell | Tanque, Soporte | Engage, Frontline | Follow-up, Peel, Control de zona | Disengage | 1/3/3/2/2 | Principal | Principal | No | Teamfight / AoE, Control de objetivos |  |
| Renata Glasc | Soporte, Mago | Peel, Utilidad, Follow-up | Disengage, Sustain | Engage, Pick | 2/1/3/1/2 | Principal | Condicional | No | Protect the carry |  |
| Renekton | Luchador, Tanque | Dive, Frontline | Burst, Split push, Follow-up | Engage, Pick | 2/2/2/2/1 | Secundaria | No | Secundaria | Dive |  |
| Rengar | Asesino, Luchador | Pick, Burst, Dive | — | Split push | 3/1/2/2/1 | Secundaria | No | Principal | Pick, Dive |  |
| Riven | Luchador, Asesino | Burst, Dive, Split push | Follow-up | Disengage, Engage | 3/2/2/3/1 | Secundaria | No | Principal | Dive, Split push |  |
| Rumble | Luchador, Mago | Follow-up, Control de zona, DPS sostenido | Frontline, Burst | Engage | 3/2/2/1/1 | Principal | Secundaria | No | Teamfight / AoE |  |
| Ryze | Mago | DPS sostenido, Split push | Burst, Utilidad | Pick, Disengage | 3/1/2/2/2 | Secundaria | No | No | Split push |  |
| Samira | Tirador, Asesino | Follow-up, Dive, Burst | DPS sostenido | Peel | 3/2/1/3/1 | Secundaria | Condicional | Secundaria | Dive |  |
| Sejuani | Tanque | Engage, Frontline, Follow-up | Pick | Peel, Disengage | 2/2/3/2/1 | Principal | Secundaria | No | Front-to-back, Teamfight / AoE, Control de objetivos |  |
| Senna | Soporte, Tirador | DPS sostenido, Poke, Sustain, Utilidad | Asedio, Peel | Pick, Follow-up | 2/1/2/1/3 | Secundaria | No | No | Poke / asedio |  |
| Seraphine | Soporte, Mago | Follow-up, Sustain, Utilidad | Poke, Control de zona, Peel | Engage, Disengage, Asedio | 3/1/3/1/2 | Principal | Secundaria | No | Teamfight / AoE, Protect the carry |  |
| Sett | Luchador, Tanque | Frontline, Engage, Follow-up | Peel, Burst, DPS sostenido | Pick | 2/2/2/2/1 | Principal | No | No | Teamfight / AoE |  |
| Shaco | Asesino | Pick, Split push | Burst, Control de zona, Asedio | Dive | 3/1/2/2/2 | Secundaria | No | No | Pick, Split push |  |
| Shen | Tanque | Peel, Frontline, Utilidad | Engage, Split push, Follow-up | Disengage, Pick | 2/3/2/2/3 | Secundaria | No | No | Protect the carry |  |
| Shyvana | Luchador, Tanque | Dive, DPS sostenido | Follow-up, Split push, Frontline | Engage | 2/2/1/2/1 | Secundaria | No | Secundaria | Dive |  |
| Singed | Tanque, Mago | Frontline, Control de zona | Disengage, Split push, Pick | Follow-up | 2/3/2/2/1 | Secundaria | No | No | Sin especialización marcada |  |
| Sion | Tanque, Luchador | Frontline, Engage, Split push | Follow-up, Asedio, Pick | Control de zona, Disengage | 2/3/3/1/1 | Secundaria | Condicional | No | Split push |  |
| Sivir | Tirador | DPS sostenido, Asedio, Utilidad | Follow-up | Engage, Disengage | 3/1/1/1/2 | Secundaria | No | No | Front-to-back |  |
| Skarner | Tanque, Luchador | Engage, Frontline, Pick | Follow-up, Control de zona | Disengage, Peel | 2/3/3/2/1 | Secundaria | Condicional | No | Pick |  |
| Smolder | Tirador, Mago | DPS sostenido, Poke | Asedio, Burst | Control de zona | 3/1/1/1/1 | Secundaria | No | No | Poke / asedio |  |
| Sona | Soporte, Mago | Sustain, Utilidad, Peel | Follow-up, Poke | Engage | 2/1/2/1/2 | Principal | Secundaria | No | Protect the carry, Front-to-back |  |
| Soraka | Soporte, Mago | Sustain, Peel, Utilidad | Disengage, Poke | — | 1/1/2/1/3 | Principal | No | No | Protect the carry, Front-to-back |  |
| Swain | Mago, Soporte | DPS sostenido, Frontline, Sustain | Follow-up, Control de zona, Pick | Engage | 2/2/2/1/1 | Principal | No | Secundaria | Sin especialización marcada |  |
| Sylas | Mago, Asesino | Dive, Burst, Follow-up | Pick, Sustain, Engage | Frontline | 2/2/1/3/1 | Principal | Secundaria | Principal | Dive |  |
| Syndra | Mago | Burst | Poke, Pick, Control de zona, Follow-up | Disengage | 3/1/2/1/1 | Secundaria | No | No | Sin especialización marcada |  |
| Tahm Kench | Tanque, Soporte | Frontline, Peel | Disengage, Pick, Utilidad | Engage, Split push, Sustain | 2/3/2/1/3 | Secundaria | No | No | Protect the carry |  |
| Taliyah | Mago, Soporte | Control de zona, Pick, Utilidad | Poke, Burst, Follow-up | Disengage | 3/1/2/1/3 | Principal | Condicional | No | Pick, Control de objetivos |  |
| Talon | Asesino | Pick, Burst, Dive | — | Split push, Follow-up | 3/1/1/2/1 | Secundaria | No | Principal | Pick, Dive |  |
| Taric | Soporte, Tanque | Peel, Sustain, Utilidad | Frontline, Follow-up, Disengage | Engage | 1/2/2/1/3 | Principal | No | No | Protect the carry, Front-to-back | Protección, sustain y utilidad; destaca en counter-engage y en mantener a salvo a sus aliados, no como iniciador principal ni enchanter puro. |
| Teemo | Tirador, Mago | Control de zona, Split push | Poke, DPS sostenido, Asedio | Pick | 3/1/2/1/2 | Secundaria | No | No | Split push |  |
| Thresh | Soporte, Tanque | Pick, Peel, Engage | Disengage, Utilidad, Frontline | Follow-up, Control de zona | 1/2/3/1/3 | Principal | Condicional | No | Pick, Protect the carry |  |
| Tristana | Tirador, Asesino | DPS sostenido, Asedio, Burst | Dive | Disengage, Follow-up | 3/1/2/2/1 | Secundaria | No | No | Sin especialización marcada |  |
| Trundle | Luchador, Tanque | Split push, Frontline | Asedio, Disengage, DPS sostenido | Follow-up, Peel, Sustain | 2/3/1/1/2 | Secundaria | No | Principal | Split push |  |
| Tryndamere | Luchador, Asesino | Split push, DPS sostenido | Dive | Follow-up | 3/2/1/2/1 | Secundaria | No | Principal | Split push |  |
| Twisted Fate | Mago, Tirador | Pick, Utilidad, Engage | Asedio, Follow-up, Poke | Split push, Burst | 3/1/2/2/2 | Secundaria | Condicional | No | Pick |  |
| Twitch | Tirador, Asesino | DPS sostenido, Follow-up | Pick | Burst | 3/1/1/2/1 | Secundaria | No | No | Front-to-back |  |
| Udyr | Luchador, Tanque | Frontline, DPS sostenido | Split push, Dive, Engage | Follow-up, Sustain | 2/3/2/2/1 | Secundaria | No | Secundaria | Sin especialización marcada |  |
| Urgot | Luchador, Tanque | Frontline, DPS sostenido | Pick, Follow-up | Split push, Control de zona | 2/2/2/1/1 | Principal | No | Secundaria | Sin especialización marcada |  |
| Varus | Tirador, Mago | Poke, DPS sostenido | Pick, Asedio, Engage | Burst | 3/1/2/1/1 | Principal | No | No | Poke / asedio, Front-to-back |  |
| Vayne | Tirador, Asesino | DPS sostenido | Split push, Pick | Peel, Disengage | 3/1/2/2/1 | Secundaria | No | Secundaria | Front-to-back |  |
| Veigar | Mago | Burst, Control de zona | Pick, Follow-up, Disengage | Poke | 3/1/3/1/1 | Principal | No | No | Sin especialización marcada |  |
| Vel'Koz | Mago, Soporte | Poke, Burst | Control de zona, Asedio, Follow-up | Disengage | 3/1/2/1/1 | Principal | No | No | Poke / asedio |  |
| Vex | Mago | Burst, Follow-up | Dive, Control de zona | — | 3/2/2/2/1 | Principal | Secundaria | No | Sin especialización marcada | No es frontline; su entrada depende de reset/ventana de definitiva. |
| Vi | Luchador, Asesino | Pick, Dive, Engage | Follow-up, Burst | Frontline | 2/2/3/2/1 | Secundaria | Condicional | No | Pick, Dive |  |
| Viego | Luchador, Asesino | DPS sostenido, Dive | Burst, Follow-up, Sustain | Split push | 3/1/2/2/1 | Secundaria | No | Principal | Dive |  |
| Viktor | Mago | Control de zona, Burst, Asedio | Poke, DPS sostenido, Follow-up | Disengage | 3/1/2/1/1 | Principal | No | No | Control de objetivos |  |
| Vladimir | Mago, Luchador | Follow-up, Sustain, Burst | DPS sostenido, Split push | Dive, Frontline | 3/2/1/1/1 | Secundaria | No | No | Sin especialización marcada |  |
| Volibear | Luchador, Tanque | Frontline, Engage, Dive | Follow-up, DPS sostenido, Split push | Sustain | 2/3/2/2/1 | Secundaria | No | Secundaria | Dive |  |
| Warwick | Luchador, Tanque | Pick, Dive, Sustain | Engage, Frontline, Follow-up | DPS sostenido | 2/2/2/1/1 | Secundaria | No | Principal | Pick, Dive |  |
| Wukong | Luchador, Tanque | Engage, Follow-up, Dive | Frontline, Burst | Disengage, Split push | 2/2/2/2/1 | Principal | Principal | No | Dive, Teamfight / AoE |  |
| Xayah | Tirador | DPS sostenido | Disengage, Follow-up | Peel | 3/2/3/1/1 | Principal | Condicional | No | Front-to-back | No clasificar como frontline ni iniciadora general; su R aporta autoprotección y reposicionamiento. |
| Xerath | Mago, Soporte | Poke, Asedio | Burst, Pick, Control de zona | Disengage | 3/1/2/1/1 | Secundaria | No | No | Poke / asedio |  |
| Xin Zhao | Luchador, Tanque | Engage, Dive, Frontline | Follow-up, DPS sostenido, Disengage | Peel, Sustain | 2/2/2/2/1 | Secundaria | No | Secundaria | Dive |  |
| Yasuo | Luchador, Asesino | DPS sostenido, Follow-up, Dive | Disengage, Split push | Burst | 3/1/2/3/2 | Principal | Principal | Secundaria | Dive, Teamfight / AoE |  |
| Yone | Luchador, Asesino | Dive, Engage, DPS sostenido | Follow-up, Burst, Split push | Pick | 3/1/2/3/1 | Principal | Condicional | Secundaria | Dive |  |
| Yorick | Luchador, Tanque | Split push, Asedio | Frontline, Control de zona | Follow-up, Sustain | 2/2/2/1/2 | Secundaria | No | No | Split push |  |
| Yunara | Tirador | DPS sostenido | Asedio | Follow-up | 3/1/1/2/0 | Secundaria | No | No | Sin especialización marcada |  |
| Yuumi | Soporte, Mago | Peel, Sustain, Utilidad | Follow-up | — | 1/1/1/3/3 | Secundaria | No | No | Protect the carry | Movilidad condicionada al aliado vinculado; no equipararla a movilidad autónoma. |
| Zaahen | Luchador | — | Frontline, Dive, DPS sostenido | Follow-up | 2/2/2/2/1 | No | No | No | Sin especialización marcada | Campeón reciente: funciones sin revisar a fondo. |
| Zac | Tanque, Luchador | Engage, Dive, Frontline | Follow-up, Disengage | Peel, Sustain | 2/3/3/2/1 | Principal | Secundaria | No | Dive, Teamfight / AoE |  |
| Zed | Asesino | Burst, Pick, Dive | Split push | Follow-up | 3/1/1/3/1 | Secundaria | No | Principal | Pick, Dive |  |
| Zeri | Tirador | DPS sostenido | Dive, Asedio, Split push | Follow-up | 2/1/2/3/0 | Secundaria | No | Secundaria | Front-to-back |  |
| Ziggs | Mago | Poke, Asedio, Control de zona | Burst, Disengage | — | 3/1/2/2/1 | Secundaria | No | No | Poke / asedio | No es iniciador ni debe etiquetarse como móvil por su W. |
| Zilean | Soporte, Mago | Utilidad, Peel, Disengage | Poke, Sustain, Follow-up | Engage | 2/1/2/2/3 | Secundaria | No | No | Protect the carry |  |
| Zoe | Mago | Poke, Pick, Burst | — | Control de zona, Follow-up | 3/1/2/2/1 | Secundaria | No | No | Pick |  |
| Zyra | Mago, Soporte | Control de zona, Poke | Follow-up, DPS sostenido, Disengage | Asedio, Engage | 3/1/3/1/1 | Secundaria | No | No | Poke / asedio, Control de objetivos |  |
