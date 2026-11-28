# Estudio para Premade Analytics 2.0.0

Fecha: 21/11/2026. Estado de partida: v1.0.0 (Electron, Windows, API de Riot con key personal).

## 0. Qué se pudo y qué no se pudo comprobar

Hecho: lectura de páginas públicas de OP.GG Desktop, Lolalytics, DraftLol, buildzcrank (comparativa), LOLTools (ranking) y búsquedas sobre Mobalytics GPI y la documentación de la API de Riot.

**No se pudo leer** (HTTP 403 o redirección): Mobalytics (GPI y su comparativa con OP.GG), Tracker.gg, League of Graphs, dpm.lol, exitlag. Lo que sé de ellos viene de resúmenes de búsqueda o de la comparativa de buildzcrank, que es de un competidor (vende su propia app), así que sus «mejor de…» son publicidad. No he podido consultar foros (Reddit) con las herramientas disponibles: las peticiones de la comunidad que aparecen abajo vienen de mi revisión anterior y de los huecos que se ven en las herramientas, no de encuestas.

Donde pone «no encontrado» significa que no apareció en lo que pude leer, no que la función no exista.

## 1. Mapa de herramientas

| Herramienta | Qué hace bien (según fuentes) | Límites / notas |
|---|---|---|
| OP.GG (web + Desktop) | Búsqueda de jugador, historial por cola, tiers y builds por región/rango/parche; overlays en partida: temporizadores de jungla e inhibidores, ward count, comparación de oro/objetos, healing tracker, info en pantalla de carga, «AI Agent» (control de voz) | Precio no indicado; duo en web aparte (duo.op.gg), no probado |
| Mobalytics | GPI: puntuación por 8 habilidades (agresión, consistencia, farmeo, peleas, supervivencia, juego en equipo, versatilidad, visión); necesita unas 5-10 partidas; medidas de comeback, throw y tilt; consejos personalizados; biblioteca de guías | Ellos mismos dicen que no pueden medir comunicación ni shot-calling; consumo de recursos (Overwolf); gratuito con anuncios + premium |
| Blitz | Importa runas, hechizos y build al elegir campeón | Anuncios en la versión gratuita; sin funciones de IA según la comparativa |
| Porofessor | Escaneo de la partida en vivo, historial a partir de League of Graphs, overlay | Overwolf, rendimiento y UI anticuada según la comparativa (fuente parcial) |
| iTero | Análisis de draft con IA en la selección de campeones, bajo consumo | Poco peso en partida; pequeño |
| Lolalytics | Estadísticas por parche, rango (por defecto Emerald+), cola Solo/Dúo y región; counters/matchups, builds, tierlist | No vi dúos ni análisis por jugador |
| DraftLol (simulador) | Barra de probabilidad con modelo sobre partidas pro (señales de equipo y de campeón), ficha de equipos y jugadores, filtro por liga | Sin sugerencias de IA, sin composición, sin cambio de posiciones; su propia página dice que el mercado de apuestas acierta más que su modelo; el acierto con solo señales de equipo es 58,3 % y con draft 63,3 % |
| Mauro Garih (mapa) | Editor de mapa para dibujar jugadas | Solo dibujo |

**Lo que no encontré en ninguna**: análisis de un grupo fijo de 5 jugadores (sinergias reales entre vosotros, quién rinde mejor con quién, roles por jugador), planes de entrenamiento que se evalúan después, comentarios por partida para el coaching, ni un mapa de muertes por fase/objetivo con sugerencia de wards a partir de vuestras propias partidas.

## 2. Dónde estamos mejor y dónde peor

Ventajas de Premade Analytics (única propuesta ahora mismo):
- Enfoque en un grupo fijo: sinergias, drivers de victoria por jugador y por equipo, sesiones y tilt.
- Coach con plan, objetivos con línea base y revisión posterior.
- Análisis de cada partida (timeline, oro, throws/comebacks, comentarios), mapa de muertes + wards sugeridas, editor táctico.
- Duelo de draft contra IA con intercambio de posiciones y veredicto propio.
- Sin anuncios, sin Overwolf, datos locales.

Carencias frente a lo que ofrece el resto:
1. **Sin comparación con el nivel de rango**: OP.GG («real-time stats» contra la media del tier), Mobalytics (GPI) y Lolalytics (por rango) dicen «eres mejor/peor que lo normal en tu elo». Nosotros solo comparamos entre vosotros mismos.
2. **Sin escaneo de partida en vivo ni overlay**: es el núcleo de Porofessor, Blitz y OP.GG Desktop.
3. **Sin importación de builds/runas** al elegir campeón (Blitz).
4. **Distribución**: instalador sin firmar (aviso de SmartScreen), sin actualizaciones automáticas, solo Windows, UI solo en español, cada persona necesita su API key.
5. **Datos del draft**: modelo con solo estadísticas pro, sin filtros de liga/parche y sin avisar de muestras pequeñas.
6. **Arbustos**: hay que trazarlos a mano (Riot no los publica).

## 3. Restricciones

- **API key**: la documentación de Riot dice que las claves personales son para proyectos pequeños y personales, y que no se pueden usar para una aplicación con usuarios públicos (incluidas alfas o betas abiertas). Una clave de producción exige un prototipo casi completo y un proceso de aprobación sin plazo fijo. Si 2.0.0 se reparte más allá del grupo, cada persona debe usar su propia clave, o hay que solicitar producción. Los límites de producción publicados son mucho mayores que los de una clave de desarrollo.
- **Escaneo en vivo con la API**: no verifiqué en esta sesión si Spectator-v5 funciona con claves de desarrollo ni sus restricciones actuales. Hay que comprobarlo antes de planificar.
- **Cliente de League (LCU)**: leer el champ select directamente lo hacen varias apps, pero no he comprobado la política vigente de Riot; consultarla antes.

## 4. Propuesta de hoja de ruta 2.0.0

Prioridad = impacto para el grupo / esfuerzo.

### A. Imprescindible (alto impacto)
1. **Referencia de rango**: comparar métricas (CS/min, visión, muertes, daño…) con una muestra de partidas del mismo rango obtenida por la API, con aviso del tamaño de muestra. Esfuerzo medio-alto (muchas peticiones con clave de desarrollo; se puede cachear una vez por parche).
2. **Radar de habilidades del jugador** (estilo GPI, pero nuestro): 8 ejes calculados contra el propio grupo y contra la referencia de rango, con tendencia. Esfuerzo medio. Reutiliza los datos que ya hay.
3. **Distribución seria**: autoactualización, firmado de código (o guía clara de SmartScreen), ajustes de API key más claros (aviso de caducidad de 24 h), exportar/importar configuración y arbustos. Esfuerzo medio.
4. **Informe de calidad de datos del duelo**: filtros de liga y parche, aviso de muestra pequeña (menos de 10 partidas), cifras de fiabilidad visibles. Esfuerzo bajo.

### B. Mucho valor
5. **Escaneo de la partida en vivo** (rivales: rango, campeón, winrate reciente, ¿premade?): comprobar viabilidad con Spectator-v5 primero. Esfuerzo alto.
6. **Análisis de build y tiempos**: primer back, componentes, completar objetos clave frente a la media. Esfuerzo medio (hay datos de objetos).
7. **Objetivos**: dragones, heraldo, barón y torres con visión previa y muertes alrededor; plan de objetivos. Esfuerzo medio.
8. **Atlas de wards de vuestras partidas**: si la timeline incluye posiciones de wards, mapa de calor de wards colocadas/destruidas por jugador. Esfuerzo medio (verificar los eventos ya guardados).
9. **Planes de entrenamiento semanales automáticos** a partir del radar y del historial de objetivos. Esfuerzo medio.

### C. Pulido
10. UI en inglés (mercado más amplio).
11. Arbustos: plantilla compartida por el grupo (importar/exportar ya existe).
12. Notificaciones de fin de semana, informe semanal para Discord (texto copiable).
13. Rendimiento: virtualizar listas con 1000 partidas por jugador.

### D. No hacer (ahora)
- Overlay en partida: requiere Overwolf o integración con el cliente y el riesgo de incumplir políticas supera el beneficio.
- «Veredicto» de draft con IA: ni el modelo propio ni el de DraftLol justifican certeza. Mantener como referencia estadística.
- App móvil/APK: otra arquitectura (servidor para ocultar la key).

## 5. Orden sugerido

1. Fase 1 (rápida): 4, 3 (parte de actualización) y 11.
2. Fase 2: 2 y 6, que usan datos ya descargados.
3. Fase 3: 1 y 8 (más datos y peticiones).
4. Fase 4: comprobar viabilidad de 5; si es viable, hacerlo; si no, descartarlo.

## 6. Preguntas abiertas
- ¿Se va a repartir más allá de las cinco personas? Cambia la ruta de la API key.
- ¿Merece la pena una referencia de rango con muestra propia, dado el límite de peticiones?
- ¿Qué prefieres priorizar: análisis profundo (A2, B6-B9) o producto distribuible (A3)?
