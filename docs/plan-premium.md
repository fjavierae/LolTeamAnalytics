# Plan «producto premium»

Rama de trabajo: `mejoras-premium`. `main` no cambia hasta que se apruebe (el lanzador de los compañeros descarga `main`).

## Diagnóstico

La identidad visual ya es buena: tipografía, paleta oro/azul, cartas de jugador, enciclopedia y mapa. Añadir más efectos no es lo que falta. Lo que falla es esto:

1. **El inicio no dice qué hacer ahora.** Muestra cinco cartas y un historial; los objetivos de la próxima partida están escondidos en Entrenar › Mi plan.
2. **Pantallas muy largas sin índice.** Con la ventana al mínimo: Partidas 5.766 px, Coach 5.837, Composiciones 5.019, Jugadores 4.890.
3. **El entrenador ocupa mucho.** Flota sobre el contenido y su globo grande empuja la información en el análisis de partida, Mi plan y Duelo.
4. **«Entrenar» mezcla cosas distintas** en seis pestañas (juegos, coaching y apuntes).
5. **Movimiento desigual:** unas zonas tienen animación y otras cambian de golpe.

## Nivel 1 · Imprescindible

Hecho en la fase 1 (probado en la app):

- Imagen rota en Grabaciones para campeones de nombre compuesto (Tahm Kench).
- El informe semanal enseñaba los `**` y guiones en crudo.
- La comparativa de 30 días usaba la flecha como «bien/mal» (Muertes ▼ +0.2) y hablaba de verde cuando es azul.
- Partidas, grabaciones y tarjetas del coach no se podían usar con teclado; Escape no cerraba el análisis.
- Sin foco visible ni respeto a «reducir movimiento» de Windows.
- Se abrían enlaces de cualquier protocolo, no solo web.
- El entrenador tapaba el final de las pantallas.
- Cabecera del análisis descuadrada, errata «campeónes», dos pestañas llamadas «Composiciones» y un aviso de desarrollo ya caducado.

Pendiente:

| Problema | Evidencia | Solución | Dificultad |
|---|---|---|---|
| Si la ventana se cae, queda en blanco | `main.js` no escucha `render-process-gone` ni errores no capturados | Registrar el error y recargar una vez | Baja |
| El código de pruebas viaja con la app | `main.js`, de la línea ~575 al final | Moverlo a `test/harness.js`, cargado solo con `LTA_SHOT` | Baja |
| `app.js` concentra todos los clics en una cadena de `else if` | Un manejador con unos 40 atributos | Registro de acciones por módulo | Media |

## Nivel 2 · Experiencia premium

| Función | Qué hace | Problema que resuelve | Cómo funciona | Valor | Dificultad |
|---|---|---|---|---|---|
| **Sala de mando** | Cabecera del inicio con tus 2 objetivos, el veredicto de la última partida y el mejor pick para hoy | El inicio no dice qué hacer | Reutiliza objetivos, análisis y asesor que ya existen | Alto: se entiende en 5 segundos | Media |
| **Pantalla de fin de partida** | Al acabar, resumen animado con lo cumplido y lo fallado | Hay que ir a buscar el análisis | Se dispara al detectar el final y lanza también el análisis del minimapa | Alto | Media |
| **Identidad por jugador** | Acento, fondo y emblema según la región de Runeterra de su campeón principal | Todas las pantallas se sienten iguales | La paleta por campeón ya se calcula; falta la tabla de regiones | Medio, muy vistoso | Baja-media |
| **Sistema de movimiento** | Transiciones entre pestañas y entrada escalonada de paneles | Cambios bruscos | View Transitions de Chromium, sin dependencias | Medio | Baja |
| **Entrenador integrado** | Franja compacta en vez de figura flotante y globo grande | Ocupa y tapa | Mismo personaje y frases, otra composición | Medio-alto | Baja |
| **Índice lateral** | Saltar entre secciones en las pantallas largas | Mucho desplazamiento | Se genera con los títulos de la pantalla | Medio | Baja |
| **Estados vacíos y de carga** | Esqueletos y explicación de qué falta y cuánto | «Calculando…» a secas | Un componente común | Medio | Baja |

## Nivel 3 · Innovación

| Función | Qué hace | Problema que resuelve | Cómo funciona | Valor | Dificultad |
|---|---|---|---|---|---|
| **¿Qué harías aquí?** | Pausa tu grabación antes de una muerte o un objetivo y te pregunta qué harías; luego sigue el vídeo | Ver una repetición es pasivo | Eventos de la grabación + posiciones del minimapa | Muy alto: entrena decisiones con tus partidas | Media-alta |
| **Contratos del equipo** | Retos semanales de los cinco, con progreso de temporada | Cuesta mantener la constancia | Se verifican solos con las partidas nuevas | Alto | Media |
| **Resumen de temporada** | Imagen para Discord: mejor dúo, campeón fetiche, remontada del mes | Los datos no salen de la app | Se dibuja en un lienzo y se exporta | Medio-alto | Baja-media |
| **Carrete de jugadas** | Clips automáticos de kills y objetivos | Buscar momentos a mano | Recorta la grabación en los eventos | Alto | Media-alta |

## Orden propuesto

1. ~~Fase 2: Sala de mando, entrenador integrado y sistema de movimiento.~~ Hecha.
2. ~~Fase 3: pantalla de fin de partida y ¿Qué harías aquí?~~ Hecha.
3. Fase 4: contratos del equipo, identidad por región y resumen de temporada.
