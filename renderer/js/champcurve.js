// Cuándo pega fuerte cada campeón y quién depende de su definitiva en las peleas. SOLO DATOS.
// Es criterio de juego, no estadística: ninguna de las fuentes de la app da fuerza por minuto de partida. Un campeón que no está en
// una lista se trata como «sin pico marcado»: se corrige o amplía aquí.
const set = (s) => new Set(s.split(' '));
export const CURVE = {
  // dominan los primeros minutos
  early: set('darius draven elise jarvaniv kalista leesin lucian nidalee olaf pantheon pyke quinn reksai renekton talon volibear warwick xinzhao'),
  // crecen con objetos o niveles y mandan tarde (se suman los marcados como «scale» en la tabla de estilos)
  late: set('aphelios aurelionsol azir cassiopeia gangplank gwen jax jinx karthus kassadin kayle kogmaw nasus ornn ryze senna sivir smolder twitch vayne veigar viktor vladimir yunara zeri'),
  // su definitiva es la herramienta que decide la pelea
  teamUlt: set('amumu annie ashe diana fiddlesticks galio jarvaniv karthus kennen leona malphite missfortune monkeyking neeko nocturne orianna rell rumble sejuani seraphine shen sona twistedfate yasuo zyra'),
};
