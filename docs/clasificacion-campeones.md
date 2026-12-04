# Clasificación táctica de campeones

Versión: revisión 1 · parche 16.23. Para corregir un campeón, edita su fila en `renderer/js/champroles.js`.

Hay tres capas independientes:

1. **Arquetipo:** etiquetas de Riot (Data Dragon 16.23.1).
2. **Funciones tácticas:** juicio de juego escrito a mano, en tres niveles. **No es un dato de Riot** y está pendiente de que lo revise alguien campeón a campeón.
3. **Perfil numérico:** daño/aguante/control/movilidad/utilidad (0–3), de los datos del cliente publicados por Community Dragon (`playstyleInfo`), descargados para 16.23.1. Solo describe; no asigna funciones (salvo el reparto físico/mágico, que usa el tipo de daño).

En el analizador una función principal cuenta 1, una secundaria 0,5 y una condicionada 0,25. Enchanters (para «proteger al carry»): janna, lulu, soraka, sona, nami, yuumi, karma, milio, renata, ivern, seraphine.

## Funciones (campeones que la tienen como principal)

| Función | Definición | Nº | Campeones |
|---|---|---|---|
| Engage | Inicia una pelea de forma fiable o fuerza el comienzo del combate. | 36 | Alistar, Amumu, Briar, Fiddlesticks, Galio, Gragas, Hecarim, Jarvan IV, Kennen, Kled, Leona, Lissandra, Malphite, Maokai, Nautilus, Neeko, Nunu y Willump, Ornn, Pantheon, Pyke, Rakan, Rammus, Rek'Sai, Rell, Sejuani, Sett, Sion, Skarner, Thresh, Twisted Fate, Vi, Volibear, Wukong, Xin Zhao, Yone, Zac |
| Follow-up | Sigue una iniciación aliada y añade control o daño. | 29 | Annie, Aurora, Fiddlesticks, Galio, Gnar, Gragas, Jhin, Karthus, Katarina, Kennen, Lillia, Malphite, Miss Fortune, Neeko, Orianna, Ornn, Qiyana, Renata Glasc, Rumble, Samira, Sejuani, Seraphine, Sett, Sylas, Twitch, Vex, Vladimir, Wukong, Yasuo |
| Disengage | Dificulta que el rival entre o permite romper una pelea. | 7 | Braum, Gragas, Janna, K'Sante, Lulu, Poppy, Zilean |
| Peel | Protege a un aliado concreto con control, mitigación, curas, desplazamiento o salvamento. | 20 | Braum, Galio, Ivern, Janna, Karma, Lulu, Milio, Morgana, Nami, Poppy, Rakan, Renata Glasc, Shen, Sona, Soraka, Tahm Kench, Taric, Thresh, Yuumi, Zilean |
| Frontline | Ocupa espacio delante del equipo y soporta presión en la pelea. | 38 | Aatrox, Alistar, Amumu, Braum, Cho'Gath, Darius, Dr. Mundo, Garen, Gnar, Illaoi, K'Sante, Leona, Malphite, Maokai, Mordekaiser, Nasus, Nautilus, Nunu y Willump, Olaf, Ornn, Poppy, Rammus, Rell, Renekton, Sejuani, Sett, Shen, Singed, Sion, Skarner, Swain, Tahm Kench, Trundle, Udyr, Urgot, Volibear, Xin Zhao, Zac |
| Dive | Alcanza la retaguardia enemiga y amenaza a sus carries. | 39 | Akali, Ambessa, Bel'Veth, Briar, Camille, Diana, Ekko, Evelynn, Fizz, Hecarim, Irelia, Jarvan IV, Kassadin, Kayn, Kled, Lee Sin, Naafiri, Nilah, Nocturne, Olaf, Pantheon, Rek'Sai, Renekton, Rengar, Riven, Samira, Shyvana, Sylas, Talon, Vi, Viego, Volibear, Warwick, Wukong, Xin Zhao, Yasuo, Yone, Zac, Zed |
| Pick | Aísla, atrapa o elimina objetivos antes de la pelea completa. | 36 | Ahri, Akshan, Bardo, Blitzcrank, Camille, Cho'Gath, Elise, Evelynn, Fizz, Kha'Zix, LeBlanc, Lee Sin, Lissandra, Lux, Malzahar, Mordekaiser, Morgana, Naafiri, Nautilus, Nocturne, Pantheon, Pyke, Qiyana, Quinn, Rek'Sai, Rengar, Shaco, Skarner, Taliyah, Talon, Thresh, Twisted Fate, Vi, Warwick, Zed, Zoe |
| Poke | Desgasta desde distancia segura antes de comprometerse. | 22 | Anivia, Brand, Caitlyn, Corki, Ezreal, Hwei, Jayce, Jhin, Karma, Lux, Mel, Miss Fortune, Nidalee, Nunu y Willump, Senna, Smolder, Varus, Vel'Koz, Xerath, Ziggs, Zoe, Zyra |
| Asedio | Ayuda a presionar estructuras y a atacarlas o defenderlas. | 13 | Azir, Caitlyn, Heimerdinger, Jayce, Jinx, Kog'Maw, Malzahar, Sivir, Tristana, Viktor, Xerath, Yorick, Ziggs |
| DPS sostenido | Su daño constante en peleas largas es parte central de su función. | 49 | Akshan, Aphelios, Ashe, Aurelion Sol, Azir, Bel'Veth, Caitlyn, Cassiopeia, Darius, Draven, Ezreal, Fiora, Graves, Gwen, Jax, Jinx, Kai'Sa, Kalista, Karthus, Kayle, Kindred, Kog'Maw, Lillia, Lucian, Maestro Yi, Miss Fortune, Mordekaiser, Nilah, Olaf, Rumble, Ryze, Senna, Shyvana, Sivir, Smolder, Swain, Tristana, Tryndamere, Twitch, Udyr, Urgot, Varus, Vayne, Viego, Xayah, Yasuo, Yone, Yunara, Zeri |
| Burst | Concentra mucho daño en una ventana corta. | 42 | Ahri, Akali, Ambessa, Annie, Aurora, Brand, Corki, Diana, Draven, Ekko, Elise, Evelynn, Fizz, Graves, Jhin, Kai'Sa, Kassadin, Katarina, Kayn, Kha'Zix, LeBlanc, Lucian, Lux, Mel, Naafiri, Neeko, Nidalee, Qiyana, Rengar, Riven, Samira, Sylas, Syndra, Talon, Tristana, Veigar, Vel'Koz, Vex, Viktor, Vladimir, Zed, Zoe |
| Split push | Presiona una línea lateral con amenaza real sobre estructuras o en duelos. | 19 | Camille, Fiora, Gangplank, Garen, Gwen, Illaoi, Irelia, Jax, Maestro Yi, Nasus, Quinn, Riven, Ryze, Shaco, Sion, Teemo, Trundle, Tryndamere, Yorick |
| Control de zona | Limita espacios, accesos o rutas. | 25 | Anivia, Aurelion Sol, Azir, Brand, Caitlyn, Cassiopeia, Fiddlesticks, Gangplank, Heimerdinger, Hwei, Illaoi, Kennen, Lissandra, Malzahar, Maokai, Morgana, Orianna, Rumble, Singed, Taliyah, Teemo, Veigar, Viktor, Ziggs, Zyra |
| Sustain | Aporta curación, regeneración o capacidad de seguir en combate. | 14 | Aatrox, Dr. Mundo, Ivern, Milio, Nami, Senna, Seraphine, Sona, Soraka, Swain, Taric, Vladimir, Warwick, Yuumi |
| Utilidad | Herramientas de equipo que no son daño: visión, velocidad, escudos, resurrección… | 24 | Ashe, Bardo, Ivern, Janna, Kalista, Karma, Kayle, Lulu, Milio, Nami, Orianna, Rakan, Renata Glasc, Senna, Seraphine, Shen, Sivir, Sona, Soraka, Taliyah, Taric, Twisted Fate, Yuumi, Zilean |

## Campeón a campeón

| Campeón | Arquetipo (Riot) | Principales | Secundarias | Condicionadas | Perfil D/A/C/M/U | Notas |
|---|---|---|---|---|---|---|
| Aatrox | Luchador | Frontline, Sustain | Follow-up, Dive, DPS sostenido | Engage, Split push | 3/3/2/2/2 |  |
| Ahri | Mago, Asesino | Pick, Burst | Follow-up, Poke, Dive | Disengage | 3/1/2/3/1 |  |
| Akali | Asesino | Dive, Burst | Pick, Follow-up | Split push | 3/1/1/3/1 |  |
| Akshan | Tirador, Asesino | DPS sostenido, Pick | Burst, Poke, Dive | Split push, Utilidad | 3/1/1/3/2 |  |
| Alistar | Tanque, Soporte | Engage, Frontline | Peel, Disengage, Follow-up | Control de zona | 1/3/3/1/2 |  |
| Ambessa | Luchador, Asesino | Dive, Burst | Follow-up, DPS sostenido | Frontline, Split push | 3/2/1/3/1 |  |
| Amumu | Tanque, Soporte | Engage, Frontline | Follow-up, Control de zona | Peel | 2/3/3/1/1 |  |
| Anivia | Mago | Control de zona, Poke | Asedio, Disengage | Follow-up, Burst | 3/1/3/1/2 |  |
| Annie | Mago, Soporte | Burst, Follow-up | Engage, Pick | Control de zona | 3/1/3/1/2 |  |
| Aphelios | Tirador | DPS sostenido | Follow-up, Control de zona, Asedio | — | 3/1/2/1/1 |  |
| Ashe | Tirador, Soporte | DPS sostenido, Utilidad | Pick, Poke, Control de zona | Engage | 2/1/3/1/2 |  |
| Aurelion Sol | Mago | DPS sostenido, Control de zona | Poke, Asedio, Follow-up | — | 3/1/2/2/1 |  |
| Aurora | Mago, Asesino | Burst, Follow-up | Control de zona, Poke, Dive | Disengage | 3/1/2/3/1 |  |
| Azir | Mago, Tirador | DPS sostenido, Asedio, Control de zona | Poke, Disengage, Follow-up | Engage | 3/1/2/2/1 |  |
| Bardo | Soporte, Mago | Utilidad, Pick | Peel, Engage, Disengage | Control de zona, Sustain | 1/1/3/2/3 |  |
| Bel'Veth | Luchador | DPS sostenido, Dive | Asedio, Split push | Follow-up | 3/1/2/3/1 |  |
| Blitzcrank | Tanque, Soporte | Pick | Engage, Disengage | Frontline, Peel | 1/2/3/1/1 |  |
| Brand | Mago, Soporte | Burst, Poke, Control de zona | Follow-up, DPS sostenido | — | 3/1/2/1/1 |  |
| Braum | Tanque, Soporte | Peel, Disengage, Frontline | Follow-up | Engage | 1/2/3/1/2 |  |
| Briar | Luchador, Asesino | Dive, Engage | DPS sostenido, Sustain, Follow-up | Frontline | 2/2/3/3/1 |  |
| Caitlyn | Tirador | DPS sostenido, Asedio, Poke, Control de zona | — | Pick | 3/1/2/2/1 |  |
| Camille | Luchador, Asesino | Dive, Pick, Split push | Engage, Burst | Follow-up | 3/2/2/3/1 |  |
| Cassiopeia | Mago | DPS sostenido, Control de zona | Disengage, Follow-up | Burst | 3/1/3/1/1 |  |
| Cho'Gath | Tanque, Mago | Frontline, Pick | Follow-up, Control de zona, Disengage | Burst, Asedio | 2/3/2/1/1 |  |
| Corki | Tirador, Mago | Poke, Burst | DPS sostenido, Asedio | Dive | 3/1/1/2/1 |  |
| Darius | Luchador, Tanque | Frontline, DPS sostenido | Follow-up | Split push, Pick, Burst | 3/2/2/1/1 |  |
| Diana | Luchador, Asesino | Dive, Burst | Follow-up, Engage | Frontline | 3/2/2/2/1 |  |
| Dr. Mundo | Tanque, Luchador | Frontline, Sustain | Split push | Follow-up | 2/3/1/1/1 |  |
| Draven | Tirador | DPS sostenido, Burst | Asedio | Pick | 3/1/1/2/1 |  |
| Ekko | Asesino, Mago | Dive, Burst | Follow-up, Control de zona, Pick | Disengage | 3/2/2/3/1 |  |
| Elise | Asesino, Mago | Pick, Burst | Dive, Follow-up | Asedio | 2/2/2/2/1 |  |
| Evelynn | Asesino, Mago | Pick, Burst, Dive | — | Follow-up | 2/2/1/2/2 |  |
| Ezreal | Tirador, Mago | Poke, DPS sostenido | Burst | Pick, Asedio | 1/1/1/1/1 |  |
| Fiddlesticks | Mago, Soporte | Engage, Follow-up, Control de zona | Burst, Pick | Utilidad | 3/1/3/1/1 |  |
| Fiora | Luchador, Asesino | Split push, DPS sostenido | Dive | Burst, Sustain | 3/2/2/2/2 |  |
| Fizz | Asesino, Luchador | Dive, Burst, Pick | Follow-up | Disengage | 3/1/2/3/1 |  |
| Galio | Tanque, Mago | Follow-up, Peel, Engage | Frontline, Control de zona, Disengage | Burst | 2/3/3/2/1 |  |
| Gangplank | Luchador | Split push, Control de zona | Poke, Burst, Utilidad | Asedio, Follow-up | 3/1/1/1/2 |  |
| Garen | Luchador, Tanque | Frontline, Split push | Burst, Dive | Follow-up | 2/3/1/1/1 |  |
| Gnar | Luchador, Tanque | Follow-up, Frontline | Engage, Poke, Split push | Disengage, Control de zona | 2/3/2/2/1 |  |
| Gragas | Luchador, Mago | Disengage, Engage, Follow-up | Frontline, Burst, Control de zona | Pick, Peel | 2/3/3/2/1 |  |
| Graves | Tirador | DPS sostenido, Burst | Poke, Dive | Frontline, Split push | 3/2/1/2/2 |  |
| Gwen | Luchador | DPS sostenido, Split push | Dive, Follow-up | Frontline | 3/2/1/3/1 |  |
| Hecarim | Luchador, Tanque | Engage, Dive | Follow-up, Frontline | Burst | 2/2/2/2/1 |  |
| Heimerdinger | Mago, Soporte | Asedio, Control de zona | Split push, Poke, Disengage | Follow-up | 3/1/2/1/2 |  |
| Hwei | Mago, Soporte | Poke, Control de zona | Burst, Follow-up, Asedio | Disengage, Pick, Peel | 3/1/3/1/2 |  |
| Illaoi | Luchador, Tanque | Split push, Frontline, Control de zona | DPS sostenido | Follow-up | 3/2/1/1/1 |  |
| Irelia | Luchador, Asesino | Dive, Split push | DPS sostenido, Follow-up | Engage, Burst | 2/2/2/3/2 |  |
| Ivern | Soporte, Mago | Peel, Utilidad, Sustain | Disengage, Control de zona | Engage, Follow-up | 1/1/3/2/3 |  |
| Janna | Soporte, Mago | Peel, Disengage, Utilidad | Sustain | Engage | 1/1/3/1/3 |  |
| Jarvan IV | Luchador, Tanque | Engage, Dive | Follow-up, Frontline, Control de zona | Pick, Peel | 2/2/2/2/2 |  |
| Jax | Luchador | Split push, DPS sostenido | Dive, Follow-up | Frontline, Engage | 3/2/2/2/1 |  |
| Jayce | Luchador, Tirador | Poke, Asedio | Burst, Split push | Disengage | 3/1/1/2/2 |  |
| Jhin | Tirador, Mago | Poke, Follow-up, Burst | Asedio, Pick, Control de zona | Utilidad | 3/1/2/1/1 |  |
| Jinx | Tirador | DPS sostenido, Asedio | Follow-up, Poke, Control de zona | — | 3/1/2/1/1 |  |
| K'Sante | Tanque, Luchador | Frontline, Disengage | Peel, Engage, Pick | Follow-up, Dive | 2/3/3/2/2 |  |
| Kai'Sa | Tirador, Mago | DPS sostenido, Burst | Dive, Follow-up | Pick | 3/1/0/3/1 |  |
| Kalista | Tirador | DPS sostenido, Utilidad | Peel, Engage, Asedio | Dive | 3/1/1/3/2 |  |
| Karma | Mago, Soporte | Poke, Peel, Utilidad | Disengage, Sustain | Engage | 2/1/2/1/2 |  |
| Karthus | Mago | DPS sostenido, Follow-up | Burst, Control de zona | Poke | 3/1/1/1/2 |  |
| Kassadin | Asesino, Mago | Dive, Burst | Pick, Split push | Follow-up | 3/2/1/3/1 |  |
| Katarina | Asesino, Mago | Burst, Follow-up | Dive | Pick | 3/1/1/3/1 |  |
| Kayle | Tirador, Mago | DPS sostenido, Utilidad | Asedio, Split push | Peel | 3/1/1/1/3 |  |
| Kayn | Luchador, Asesino | Dive, Burst | Pick, Follow-up | Frontline, Sustain | 3/1/1/3/1 |  |
| Kennen | Mago | Engage, Follow-up, Control de zona | Burst, Poke | Dive | 3/1/3/1/1 |  |
| Kha'Zix | Asesino | Pick, Burst | Dive | Follow-up | 3/1/1/2/1 |  |
| Kindred | Tirador | DPS sostenido | Utilidad, Pick | Peel, Dive | 3/1/2/3/2 |  |
| Kled | Luchador | Engage, Dive | Follow-up, Frontline, Split push | Burst | 3/2/1/3/1 |  |
| Kog'Maw | Tirador, Mago | DPS sostenido, Asedio | Poke | — | 3/1/1/1/1 |  |
| LeBlanc | Asesino, Mago | Burst, Pick | Dive, Poke | Disengage | 3/1/2/3/1 |  |
| Lee Sin | Luchador, Asesino | Pick, Dive | Engage, Disengage, Follow-up | Peel, Burst | 3/2/2/3/1 |  |
| Leona | Tanque, Soporte | Engage, Frontline | Pick, Follow-up | Peel | 1/3/3/1/1 |  |
| Lillia | Luchador, Mago | DPS sostenido, Follow-up | Disengage, Poke, Control de zona | Engage | 3/1/2/2/2 |  |
| Lissandra | Mago | Engage, Control de zona, Pick | Follow-up, Burst, Disengage | Peel | 3/1/3/2/1 |  |
| Locke | Asesino, Mago | — | — | — | 3/2/1/3/1 |  |
| Lucian | Tirador, Asesino | DPS sostenido, Burst | — | Dive, Pick | 3/1/1/3/1 |  |
| Lulu | Soporte, Mago | Peel, Utilidad, Disengage | Sustain | Engage, Follow-up | 2/1/2/1/3 |  |
| Lux | Mago, Soporte | Poke, Burst, Pick | Control de zona, Peel, Asedio | Disengage, Utilidad | 3/1/2/1/2 |  |
| Maestro Yi | Luchador, Asesino | DPS sostenido, Split push | Dive | Follow-up | 3/1/1/2/1 |  |
| Malphite | Tanque, Mago | Engage, Frontline, Follow-up | Burst | Disengage | 1/3/3/1/1 |  |
| Malzahar | Mago | Pick, Control de zona, Asedio | Burst, Follow-up, DPS sostenido | Peel | 3/1/3/1/2 |  |
| Maokai | Tanque, Soporte | Engage, Control de zona, Frontline | Peel, Disengage, Pick | Sustain, Follow-up | 1/3/3/1/2 |  |
| Mel | Mago, Soporte | Poke, Burst | Follow-up, Disengage | Asedio | 3/1/2/1/1 |  |
| Milio | Soporte, Mago | Peel, Utilidad, Sustain | Disengage | — | 1/1/2/1/3 |  |
| Miss Fortune | Tirador, Mago | Follow-up, DPS sostenido, Poke | Control de zona, Burst | Asedio | 3/1/1/1/1 |  |
| Mordekaiser | Luchador, Mago | DPS sostenido, Pick, Frontline | Split push, Follow-up | Dive | 3/2/1/1/2 |  |
| Morgana | Soporte, Mago | Pick, Peel, Control de zona | Follow-up, Disengage, Utilidad | Engage | 2/1/3/1/2 |  |
| Naafiri | Asesino, Luchador | Dive, Burst, Pick | — | Follow-up, Split push | 3/1/1/3/1 |  |
| Nami | Soporte, Mago | Peel, Sustain, Utilidad | Engage, Disengage, Poke | Follow-up, Pick | 1/1/3/1/2 |  |
| Nasus | Luchador, Tanque | Split push, Frontline | Asedio | Follow-up, Peel, DPS sostenido | 2/3/2/1/1 |  |
| Nautilus | Tanque, Soporte | Engage, Pick, Frontline | Follow-up, Peel | Disengage | 1/3/3/1/1 |  |
| Neeko | Mago, Soporte | Engage, Burst, Follow-up | Control de zona, Pick | Utilidad | 3/1/3/1/1 |  |
| Nidalee | Asesino, Mago | Poke, Burst | Pick, Sustain | Split push, Dive | 3/1/1/3/2 |  |
| Nilah | Luchador, Asesino | DPS sostenido, Dive | Follow-up, Utilidad | Peel | 3/1/1/3/2 |  |
| Nocturne | Luchador, Asesino | Dive, Pick | Engage, Utilidad, Burst | Split push | 3/1/2/2/2 |  |
| Nunu y Willump | Tanque, Mago | Frontline, Engage, Poke | Follow-up, Control de zona, Utilidad | Peel, Sustain | 1/3/2/1/2 |  |
| Olaf | Luchador, Tanque | Dive, DPS sostenido, Frontline | Split push | Follow-up, Sustain | 2/2/2/1/1 |  |
| Orianna | Mago, Soporte | Control de zona, Follow-up, Utilidad | Poke, Engage, DPS sostenido | Peel, Burst, Disengage | 2/1/2/1/2 |  |
| Ornn | Tanque | Engage, Frontline, Follow-up | Utilidad, Control de zona | Peel, Disengage | 1/3/3/1/2 |  |
| Pantheon | Luchador, Asesino | Pick, Dive, Engage | Burst, Follow-up | Split push | 3/2/2/2/1 |  |
| Poppy | Tanque, Luchador | Disengage, Frontline, Peel | Engage, Follow-up, Control de zona | Pick | 2/3/3/2/1 |  |
| Pyke | Soporte, Asesino | Pick, Engage | Burst, Dive, Utilidad | Disengage | 2/1/3/3/1 |  |
| Qiyana | Asesino | Burst, Pick, Follow-up | Dive, Control de zona | Engage | 3/1/2/2/1 |  |
| Quinn | Tirador, Asesino | Split push, Pick | DPS sostenido, Burst, Utilidad | Disengage, Dive | 3/1/2/3/1 |  |
| Rakan | Soporte | Engage, Peel, Utilidad | Follow-up, Disengage, Sustain | Frontline | 1/2/3/3/3 |  |
| Rammus | Tanque | Engage, Frontline | Pick | Follow-up, Disengage, Peel | 2/3/3/2/1 |  |
| Rek'Sai | Luchador, Tanque | Pick, Dive, Engage | Burst, Follow-up | Frontline, Utilidad | 2/2/2/2/2 |  |
| Rell | Tanque, Soporte | Engage, Frontline | Follow-up, Peel, Control de zona | Disengage | 1/3/3/2/2 |  |
| Renata Glasc | Soporte, Mago | Peel, Utilidad, Follow-up | Disengage, Sustain | Engage, Pick | 2/1/3/1/2 |  |
| Renekton | Luchador, Tanque | Dive, Frontline | Burst, Split push, Follow-up | Engage, Pick | 2/2/2/2/1 |  |
| Rengar | Asesino, Luchador | Pick, Burst, Dive | — | Split push | 3/1/2/2/1 |  |
| Riven | Luchador, Asesino | Burst, Dive, Split push | Follow-up | Disengage, Engage | 3/2/2/3/1 |  |
| Rumble | Luchador, Mago | Follow-up, Control de zona, DPS sostenido | Frontline, Burst | Engage | 3/2/2/1/1 |  |
| Ryze | Mago | DPS sostenido, Split push | Burst, Utilidad | Pick, Disengage | 3/1/2/2/2 |  |
| Samira | Tirador, Asesino | Follow-up, Dive, Burst | DPS sostenido | Peel | 3/2/1/3/1 |  |
| Sejuani | Tanque | Engage, Frontline, Follow-up | Pick | Peel, Disengage | 2/2/3/2/1 |  |
| Senna | Soporte, Tirador | DPS sostenido, Poke, Sustain, Utilidad | Asedio, Peel | Pick, Follow-up | 2/1/2/1/3 |  |
| Seraphine | Soporte, Mago | Follow-up, Sustain, Utilidad | Poke, Control de zona, Peel | Engage, Disengage, Asedio | 3/1/3/1/2 |  |
| Sett | Luchador, Tanque | Frontline, Engage, Follow-up | Peel, Burst, DPS sostenido | Pick | 2/2/2/2/1 |  |
| Shaco | Asesino | Pick, Split push | Burst, Control de zona, Asedio | Dive | 3/1/2/2/2 |  |
| Shen | Tanque | Peel, Frontline, Utilidad | Engage, Split push, Follow-up | Disengage, Pick | 2/3/2/2/3 |  |
| Shyvana | Luchador, Tanque | Dive, DPS sostenido | Follow-up, Split push, Frontline | Engage | 2/2/1/2/1 |  |
| Singed | Tanque, Mago | Frontline, Control de zona | Disengage, Split push, Pick | Follow-up | 2/3/2/2/1 |  |
| Sion | Tanque, Luchador | Frontline, Engage, Split push | Follow-up, Asedio, Pick | Control de zona, Disengage | 2/3/3/1/1 |  |
| Sivir | Tirador | DPS sostenido, Asedio, Utilidad | Follow-up | Engage, Disengage | 3/1/1/1/2 |  |
| Skarner | Tanque, Luchador | Engage, Frontline, Pick | Follow-up, Control de zona | Disengage, Peel | 2/3/3/2/1 |  |
| Smolder | Tirador, Mago | DPS sostenido, Poke | Asedio, Burst | Control de zona | 3/1/1/1/1 |  |
| Sona | Soporte, Mago | Sustain, Utilidad, Peel | Follow-up, Poke | Engage | 2/1/2/1/2 |  |
| Soraka | Soporte, Mago | Sustain, Peel, Utilidad | Disengage, Poke | — | 1/1/2/1/3 |  |
| Swain | Mago, Soporte | DPS sostenido, Frontline, Sustain | Follow-up, Control de zona, Pick | Engage | 2/2/2/1/1 |  |
| Sylas | Mago, Asesino | Dive, Burst, Follow-up | Pick, Sustain, Engage | Frontline | 2/2/1/3/1 |  |
| Syndra | Mago | Burst | Poke, Pick, Control de zona, Follow-up | Disengage | 3/1/2/1/1 |  |
| Tahm Kench | Tanque, Soporte | Frontline, Peel | Disengage, Pick, Utilidad | Engage, Split push, Sustain | 2/3/2/1/3 |  |
| Taliyah | Mago, Soporte | Control de zona, Pick, Utilidad | Poke, Burst, Follow-up | Disengage | 3/1/2/1/3 |  |
| Talon | Asesino | Pick, Burst, Dive | — | Split push, Follow-up | 3/1/1/2/1 |  |
| Taric | Soporte, Tanque | Peel, Sustain, Utilidad | Frontline, Follow-up, Disengage | Engage | 1/2/2/1/3 | Protección y utilidad; no es una enchanter pura ni un iniciador principal. |
| Teemo | Tirador, Mago | Control de zona, Split push | Poke, DPS sostenido, Asedio | Pick | 3/1/2/1/2 |  |
| Thresh | Soporte, Tanque | Pick, Peel, Engage | Disengage, Utilidad, Frontline | Follow-up, Control de zona | 1/2/3/1/3 |  |
| Tristana | Tirador, Asesino | DPS sostenido, Asedio, Burst | Dive | Disengage, Follow-up | 3/1/2/2/1 |  |
| Trundle | Luchador, Tanque | Split push, Frontline | Asedio, Disengage, DPS sostenido | Follow-up, Peel, Sustain | 2/3/1/1/2 |  |
| Tryndamere | Luchador, Asesino | Split push, DPS sostenido | Dive | Follow-up | 3/2/1/2/1 |  |
| Twisted Fate | Mago, Tirador | Pick, Utilidad, Engage | Asedio, Follow-up, Poke | Split push, Burst | 3/1/2/2/2 |  |
| Twitch | Tirador, Asesino | DPS sostenido, Follow-up | Pick | Burst | 3/1/1/2/1 |  |
| Udyr | Luchador, Tanque | Frontline, DPS sostenido | Split push, Dive, Engage | Follow-up, Sustain | 2/3/2/2/1 |  |
| Urgot | Luchador, Tanque | Frontline, DPS sostenido | Pick, Follow-up | Split push, Control de zona | 2/2/2/1/1 |  |
| Varus | Tirador, Mago | Poke, DPS sostenido | Pick, Asedio, Engage | Burst | 3/1/2/1/1 |  |
| Vayne | Tirador, Asesino | DPS sostenido | Split push, Pick | Peel, Disengage | 3/1/2/2/1 |  |
| Veigar | Mago | Burst, Control de zona | Pick, Follow-up, Disengage | Poke | 3/1/3/1/1 |  |
| Vel'Koz | Mago, Soporte | Poke, Burst | Control de zona, Asedio, Follow-up | Disengage | 3/1/2/1/1 |  |
| Vex | Mago | Burst, Follow-up | Dive, Disengage, Control de zona | Engage | 3/2/2/2/1 |  |
| Vi | Luchador, Asesino | Pick, Dive, Engage | Follow-up, Burst | Frontline | 2/2/3/2/1 |  |
| Viego | Luchador, Asesino | DPS sostenido, Dive | Burst, Follow-up, Sustain | Split push | 3/1/2/2/1 |  |
| Viktor | Mago | Control de zona, Burst, Asedio | Poke, DPS sostenido, Follow-up | Disengage | 3/1/2/1/1 |  |
| Vladimir | Mago, Luchador | Follow-up, Sustain, Burst | DPS sostenido, Split push | Dive, Frontline | 3/2/1/1/1 |  |
| Volibear | Luchador, Tanque | Frontline, Engage, Dive | Follow-up, DPS sostenido, Split push | Sustain | 2/3/2/2/1 |  |
| Warwick | Luchador, Tanque | Pick, Dive, Sustain | Engage, Frontline, Follow-up | DPS sostenido | 2/2/2/1/1 |  |
| Wukong | Luchador, Tanque | Engage, Follow-up, Dive | Frontline, Burst | Disengage, Split push | 2/2/2/2/1 |  |
| Xayah | Tirador | DPS sostenido | Disengage, Follow-up | Peel, Engage, Control de zona | 3/2/3/1/1 |  |
| Xerath | Mago, Soporte | Poke, Asedio | Burst, Pick, Control de zona | Disengage | 3/1/2/1/1 |  |
| Xin Zhao | Luchador, Tanque | Engage, Dive, Frontline | Follow-up, DPS sostenido, Disengage | Peel, Sustain | 2/2/2/2/1 |  |
| Yasuo | Luchador, Asesino | DPS sostenido, Follow-up, Dive | Disengage, Split push | Burst | 3/1/2/3/2 |  |
| Yone | Luchador, Asesino | Dive, Engage, DPS sostenido | Follow-up, Burst, Split push | Pick | 3/1/2/3/1 |  |
| Yorick | Luchador, Tanque | Split push, Asedio | Frontline, Control de zona | Follow-up, Sustain | 2/2/2/1/2 |  |
| Yunara | Tirador | DPS sostenido | Asedio | Follow-up | 3/1/1/2/0 |  |
| Yuumi | Soporte, Mago | Peel, Sustain, Utilidad | Follow-up | Engage | 1/1/1/3/3 | Movilidad condicionada: depende de ir enganchada a un aliado. |
| Zaahen | Luchador | — | Frontline, Dive, DPS sostenido | Follow-up | 2/2/2/2/1 | Campeón reciente: funciones sin revisar a fondo. |
| Zac | Tanque, Luchador | Engage, Dive, Frontline | Follow-up, Disengage | Peel, Sustain | 2/3/3/2/1 |  |
| Zed | Asesino | Burst, Pick, Dive | Split push | Follow-up | 3/1/1/3/1 |  |
| Zeri | Tirador | DPS sostenido | Dive, Asedio, Split push | Follow-up | 2/1/2/3/0 |  |
| Ziggs | Mago | Poke, Asedio, Control de zona | Burst, Disengage | Follow-up | 3/1/2/2/1 |  |
| Zilean | Soporte, Mago | Utilidad, Peel, Disengage | Poke, Sustain, Follow-up | Engage | 2/1/2/2/3 |  |
| Zoe | Mago | Poke, Pick, Burst | — | Control de zona, Follow-up | 3/1/2/2/1 |  |
| Zyra | Mago, Soporte | Control de zona, Poke | Follow-up, DPS sostenido, Disengage | Asedio, Engage | 3/1/3/1/1 |  |
