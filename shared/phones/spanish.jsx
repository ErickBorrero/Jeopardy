// Spanish on a player's phone. The TV stays in English; a player whose phone is set to Spanish gets the
// questions, the words and the buttons in Spanish. It's per player: the 🌐 button is on each phone and
// next to each name on the TV (shared/components/LangToggle.jsx), and the TV remembers it by name for next time.
import { SPANISH_KINDS } from './langs.js';

export { SPANISH_KINDS };

// On a phone: switch this phone. Shows the language it would change to.
export function LangButton({ es, send, onChange }) {
  const next = es ? 'en' : 'es';
  return (
    <button
      type="button"
      className="btn small lang-btn"
      lang={next}
      aria-label={es ? 'Switch this phone to English' : 'Cambiar este teléfono a español'}
      onClick={() => {
        onChange?.(next);
        send({ type: 'lang', lang: next });
      }}
    >
      🌐 {es ? 'English' : 'Español'}
    </button>
  );
}

// What the shared phone screens say (Jeopardy, Family Feud, joining, the winner).
export const PHONE_TEXT = {
  en: {
    game: 'Game',
    missing: "Can't find this game yet. Make sure buzzers are turned on on the TV.",
    offline: "Can't connect. Check this phone's Wi-Fi or internet.",
    trying: (n) => `Still trying to reach the TV (try ${n})…`,
    connecting: 'Connecting…',
    cantReach: "This phone can't reach the TV yet. Try this:",
    allowAndroid: (b) => `Android 17 and newer keep ${b} away from the TV until you allow it. Go to Settings → Apps → ${b} → Permissions → Nearby devices → Allow. Then close ${b} and scan the code again.`,
    allowIphone: (b) => `iPhones keep ${b} away from the TV until you allow it. Go to Settings → Privacy & Security → Local Network and turn on ${b}. Or open this page in Safari.`,
    sameWifi: 'Use the same Wi-Fi as the TV. Is there a VPN on this phone? Turn it off.',
    otherWay: 'Still nothing? Switch between Wi-Fi and mobile data, or open this page in another browser.',
    who: "Who's playing?",
    name: 'Your name',
    typeName: 'Type your name',
    join: 'Join the game',
    youreIn: (n) => `You're in, ${n}!`,
    waitStart: 'Pick your color and find your piece on the TV. The game starts soon.',
    lastColor: 'The color before',
    nextColor: 'The next color',
    colors: { pink: 'Pink', sky: 'Blue', purple: 'Purple', red: 'Red', yellow: 'Yellow', green: 'Green', orange: 'Orange', teal: 'Teal', white: 'White', black: 'Black', lime: 'Lime', brown: 'Brown' },
    sameName: (n) => `Another phone is also called ${n}. One of you should pick a different name.`,
    changeName: 'Change name',
    whichPlayer: 'Which player are you?',
    pickTeam: 'Pick your team',
    tapName: 'Now tap your name',
    typeTapName: 'Type your name, then tap your name below',
    nowTeam: 'Now pick your team',
    typeTeam: 'Type your name, then pick your team',
    changeTeam: 'Change team',
    onePhone: 'One phone per team',
    phoneFor: 'Which team is this phone for?',
    onlyOne: "Only one phone per team scans in. It's the whole team's buzzer, so everybody else can put theirs away.",
    hasPhone: '✓ has a phone',
    allHaveOne: "Every team has its phone already, so this one isn't needed. Tap a team only if its own phone stopped working.",
    teamIn: "You're in!",
    teamBuzzer: "This phone is your whole team's buzzer. One is enough! The game starts soon.",
    twoPhones: (n) => `Another phone is ${n}'s buzzer too. One is enough.`,
    pts: 'pts',
    wagerSent: 'Wager sent! Look at the TV.',
    howMuch: 'How much will you wager?',
    lockWager: 'Lock in wager',
    trueDD: 'True Daily Double',
    cantWager: (m) => `You have ${m}, so you can't wager. You can still answer the clue!`,
    lockedWager: (m) => `Wager locked in: ${m}`,
    waitClue: 'Wait for the clue on the TV',
    secret: "(kept secret until everyone's in)",
    allIn: 'All in',
    typeAnswer: 'Type your answer',
    whatIs: 'What is…',
    submit: 'Submit answer',
    answerSent: 'Answer sent ✓',
    changeAnswer: 'Change answer',
    answersIn: 'Answers are in! Look at the TV 📺',
    youWon: 'YOU WON!',
    gameOver: 'Game over',
    champion: (m) => `🎉 Champion with ${m}!`,
    place: (n, m) => `${n}${['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10 < 4 ? n % 10 : 0]} place with ${m}`,
    getReady: 'Get ready',
    waitLock: 'Wait for BUZZ! Tapping early locks you out for a moment.',
    wait: 'Wait for BUZZ!',
    dd: 'Daily Double',
    isWagering: (n) => `${n} is wagering`,
    finalNoBuzz: 'Final Jeopardy: no buzzing',
    faceoff: 'Face-off!',
    youreUp: "You're up! Go to the front, then tap the button.",
    tapFront: "Tap when you're up front",
    youreReady: 'READY ✓',
    opensWith: 'It turns into BUZZ! when the question appears.',
    anyone: 'Anyone on your team can buzz',
    buzzFor: (n) => `${n}'s phone isn't connected, so anyone on your team can buzz for ${n}`,
    bringPhone: (n) => (n ? `${n}, you're up! Take this phone to the front, then tap the button.` : 'Somebody from your team takes this phone to the front, then taps the button.'),
    watchTv: 'Watch the TV',
    facingOff: (n) => `${n} is facing off for your team`,
    wonFaceoff: (n) => `${n} won the face-off`,
    yourTurn: 'YOUR TURN!',
    sayIt: 'Say your answer out loud!',
    sayItFor: (n) => `${n}, say your answer out loud!`,
    takeTurns: 'One at a time: say your answer out loud!',
    nextIs: (n) => `Next:\u00a0${n}`,
    youreNext: "You're next",
    answering: (n) => `${n} is answering`,
    steal: 'STEAL!',
    stealTalk: 'Talk it over: one answer for your whole team',
    theySteal: (n) => `${n} can steal`,
    fastUp: 'Fast Money: go to the front',
    sayFast: 'Say the first thing you think of!',
    fastNext: 'Fast Money: leave the room until we call you. No listening!',
    comeBack: 'COME BACK!',
    fastWon: 'Your team already won Fast Money!',
    fastNoBuzz: 'Fast Money: no buzzing',
    player: (n) => `Player ${n}`,
    fastFirst: (a, b) => `Fast Money: ${a} goes first. ${b}, leave the room until we call you. No listening!`,
    fastSay: (n) => `${n}, say the first thing you think of!`,
    fastSecond: (n) => `${n}, come back in and go to the front!`,
    fastWonFor: (n) => `${n} can come back: your team already won Fast Money!`,
    buzzOpens: 'Buzzing opens for the face-off',
    in: "YOU'RE IN!",
    answerNow: 'Answer now!',
    tooSlow: 'Too slow',
    buzzedIn: (n) => `${n} buzzed in`,
    lockedOut: 'Locked out',
    alreadyAnswered: 'Your team already answered',
    buzz: 'BUZZ!',
    tooEarly: 'Too early! 🔒',
    lockedMoment: 'Locked for a moment. Wait for BUZZ!',
  },
  es: {
    game: 'Juego',
    missing: 'Todavía no encuentro este juego. Revisa que los teléfonos estén activados en la tele.',
    offline: 'No hay conexión. Revisa el Wi-Fi o el internet de este teléfono.',
    trying: (n) => `Intentando conectar con la tele (intento ${n})…`,
    connecting: 'Conectando…',
    cantReach: 'Este teléfono todavía no puede conectarse con la tele. Prueba esto:',
    allowAndroid: (b) => `Desde Android 17, ${b} no puede conectarse con la tele hasta que le des permiso. Ve a Configuración → Aplicaciones → ${b} → Permisos → Dispositivos cercanos → Permitir. Luego cierra ${b} y escanea el código otra vez.`,
    allowIphone: (b) => `En el iPhone, ${b} no puede conectarse con la tele hasta que le des permiso. Ve a Configuración → Privacidad y seguridad → Red local y activa ${b}. O abre esta página en Safari.`,
    sameWifi: 'Usa el mismo Wi-Fi que la tele. ¿Este teléfono tiene una VPN? Apágala.',
    otherWay: '¿Todavía nada? Cambia entre Wi-Fi y datos móviles, o abre esta página en otro navegador.',
    who: '¿Quién juega?',
    name: 'Tu nombre',
    typeName: 'Escribe tu nombre',
    join: 'Entrar al juego',
    youreIn: (n) => `¡Ya estás, ${n}!`,
    waitStart: 'Elige tu color y busca tu ficha en la tele. El juego empieza pronto.',
    lastColor: 'El color anterior',
    nextColor: 'El color siguiente',
    colors: { pink: 'Rosa', sky: 'Azul', purple: 'Morado', red: 'Rojo', yellow: 'Amarillo', green: 'Verde', orange: 'Anaranjado', teal: 'Turquesa', white: 'Blanco', black: 'Negro', lime: 'Verde limón', brown: 'Café' },
    sameName: (n) => `Hay otro teléfono con el nombre ${n}. Uno de los dos debe usar otro nombre.`,
    changeName: 'Cambiar nombre',
    whichPlayer: '¿Qué jugador eres?',
    pickTeam: 'Elige tu equipo',
    tapName: 'Ahora toca tu nombre',
    typeTapName: 'Escribe tu nombre y luego tócalo abajo',
    nowTeam: 'Ahora elige tu equipo',
    typeTeam: 'Escribe tu nombre y luego elige tu equipo',
    changeTeam: 'Cambiar equipo',
    onePhone: 'Un teléfono por equipo',
    phoneFor: '¿Para qué equipo es este teléfono?',
    onlyOne: 'Solo entra un teléfono por equipo. Es el botón de todo el equipo, así que los demás pueden guardar el suyo.',
    hasPhone: '✓ ya tiene teléfono',
    allHaveOne: 'Cada equipo ya tiene su teléfono, así que este no hace falta. Toca un equipo solo si su teléfono dejó de funcionar.',
    teamIn: '¡Ya están!',
    teamBuzzer: 'Este teléfono es el botón de todo tu equipo. ¡Con uno basta! El juego empieza pronto.',
    twoPhones: (n) => `Otro teléfono también es el botón de ${n}. Con uno basta.`,
    pts: 'pts',
    wagerSent: '¡Apuesta enviada! Mira la tele.',
    howMuch: '¿Cuánto quieres apostar?',
    lockWager: 'Confirmar apuesta',
    trueDD: 'Apostar todo',
    cantWager: (m) => `Tienes ${m}, así que no puedes apostar. ¡Pero sí puedes responder!`,
    lockedWager: (m) => `Apuesta confirmada: ${m}`,
    waitClue: 'Espera la pista en la tele',
    secret: '(es secreto hasta que todos apuesten)',
    allIn: 'Todo',
    typeAnswer: 'Escribe tu respuesta',
    whatIs: '¿Qué es…?',
    submit: 'Enviar respuesta',
    answerSent: 'Respuesta enviada ✓',
    changeAnswer: 'Cambiar respuesta',
    answersIn: '¡Ya están las respuestas! Mira la tele 📺',
    youWon: '¡GANASTE!',
    gameOver: 'Fin del juego',
    champion: (m) => `🎉 ¡Ganaste con ${m}!`,
    place: (n, m) => `${n}.º lugar con ${m}`,
    getReady: 'Prepárate',
    waitLock: 'Espera a que diga ¡YA! Si tocas antes, se bloquea un momento.',
    wait: 'Espera a que diga ¡YA!',
    dd: 'Doble del día',
    isWagering: (n) => `${n} está apostando`,
    finalNoBuzz: 'Final Jeopardy: aquí no se toca el botón',
    faceoff: '¡Cara a cara!',
    youreUp: '¡Te toca! Pasa al frente y toca el botón.',
    tapFront: 'Toca cuando estés al frente',
    youreReady: '¡LISTO! ✓',
    opensWith: 'Va a decir ¡YA! cuando aparezca la pregunta.',
    anyone: 'Cualquiera de tu equipo puede tocar',
    buzzFor: (n) => `El teléfono de ${n} no está conectado: cualquiera de tu equipo puede tocar por ${n}`,
    bringPhone: (n) => (n ? `¡Te toca, ${n}! Pasa al frente con este teléfono y toca el botón.` : 'Alguien de tu equipo pasa al frente con este teléfono y toca el botón.'),
    watchTv: 'Mira la tele',
    facingOff: (n) => `${n} juega el cara a cara por tu equipo`,
    wonFaceoff: (n) => `${n} ganó el cara a cara`,
    yourTurn: '¡TE TOCA!',
    sayIt: '¡Di tu respuesta en voz alta!',
    sayItFor: (n) => `${n}, ¡di tu respuesta en voz alta!`,
    takeTurns: 'Uno por uno: ¡di tu respuesta en voz alta!',
    nextIs: (n) => `Sigue\u00a0${n}.`,
    youreNext: 'Sigues tú',
    answering: (n) => `${n} está respondiendo`,
    steal: '¡A ROBAR!',
    stealTalk: 'Pónganse de acuerdo: una sola respuesta para todo el equipo',
    theySteal: (n) => `${n} puede robar`,
    fastUp: 'Dinero rápido: pasa al frente',
    sayFast: '¡Di lo primero que se te ocurra!',
    fastNext: 'Dinero rápido: sal del cuarto hasta que te llamemos. ¡No escuches!',
    comeBack: '¡VUELVE!',
    fastWon: '¡Tu equipo ya ganó el Dinero rápido!',
    fastNoBuzz: 'Dinero rápido: aquí no se toca el botón',
    player: (n) => `Jugador ${n}`,
    fastFirst: (a, b) => `Dinero rápido: empieza ${a}. ${b}, sal del cuarto hasta que te llamemos. ¡No escuches!`,
    fastSay: (n) => `${n}, ¡di lo primero que se te ocurra!`,
    fastSecond: (n) => `${n}, ¡vuelve y pasa al frente!`,
    fastWonFor: (n) => `${n} ya puede volver: ¡tu equipo ya ganó el Dinero rápido!`,
    buzzOpens: 'El botón se abre en el cara a cara',
    in: '¡TE TOCA!',
    answerNow: '¡Responde ya!',
    tooSlow: 'Muy tarde',
    buzzedIn: (n) => `${n} tocó primero`,
    lockedOut: 'Bloqueado',
    alreadyAnswered: 'Tu equipo ya respondió',
    buzz: '¡YA!',
    tooEarly: '¡Muy pronto! 🔒',
    lockedMoment: 'Bloqueado un momento. Espera a que diga ¡YA!',
  },
};

const money = (n) => `$${Number(n ?? 0).toLocaleString('en-US')}`;

// Jeopardy in Spanish: the open clue (and its answer once the TV shows it), or the categories to pick from.
export function JeopardyEs({ board, clue }) {
  if (clue)
    return (
      <div className="phone-es">
        <div className="phone-es-cat">
          {clue.category} · {money(clue.value)}
        </div>
        {clue.text && <p className="phone-es-q">{clue.text}</p>}
        {clue.answer && <p className="phone-es-a">{clue.answer}</p>}
      </div>
    );
  if (!board?.length) return null;
  return (
    <div className="phone-es">
      <div className="phone-es-cat">Categorías</div>
      <ul className="phone-es-cats">
        {board.map((c, i) => (
          <li key={i} className={c.left ? '' : 'done'}>
            {c.name}
            {c.en !== c.name && <small>{c.en}</small>}
          </li>
        ))}
      </ul>
    </div>
  );
}

// Family Feud in Spanish: the question, and the answers that are up on the board.
export function FeudEs({ question, answers }) {
  if (!question) return null;
  return (
    <div className="phone-es">
      <p className="phone-es-q">{question}</p>
      {answers?.some(Boolean) && (
        <ol className="phone-es-board">
          {answers.map((a, i) => (
            <li key={i} className={a ? '' : 'hidden'}>
              <span>{a ? a.text : i + 1}</span>
              {a && <b>{a.points}</b>}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
