import React from 'react';
import { createRoot } from 'react-dom/client';
import PhoneEntry from './shared/phones/PhoneEntry.jsx';
import { HERE } from './shared/play.js';
import './shared/styles.css';

const root = createRoot(document.getElementById('root'));
const params = new URLSearchParams(window.location.search);

// Phones open the same site with ?room=CODE and get the buzzer page instead of the game.
// The host remotes add &host=jeopardy (Jeopardy), &host=millionaire (Millionaire), &host=chain (Chain Reaction),
// &host=wavelength (Wavelength), &host=codenames (Codenames),
// &host=labyrinth (Labyrinth), &host=wallflowers (Wallflowers), &host=bingo (Bingo), &host=ladder (Word Ladder), &host=battleship (Battleship), &host=pyramid (Pyramid), &host=prophunt (Prop Hunt), &host=night (Children of the Night) or &host=1 (Family Feud).
const room = params.get('room');
// Right on a phone, without a TV: &play=phone (shared/play.js). Some games have their own screen for it (Solo.jsx).
// Which game: ?game=jeopardy, ?game=feud, ?game=millionaire, ?game=chain, ?game=wavelength, ?game=codenames, ?game=labyrinth, ?game=wallflowers, ?game=bingo, ?game=ladder, ?game=battleship, ?game=pyramid, ?game=prophunt or ?game=night. Without it, the home screen is shown.
const which = params.get('game');

const loading = (text) => root.render(<div className="loading">{text}</div>);

if (room !== null && params.get('host') === 'bingo') {
  import('./games/bingo/Remote.jsx').then(({ default: BingoRemote }) => root.render(<BingoRemote code={room.trim().toUpperCase()} />));
} else if (room !== null && params.get('host') === 'ladder') {
  import('./games/ladder/Remote.jsx').then(({ default: LadderRemote }) => root.render(<LadderRemote code={room.trim().toUpperCase()} />));
} else if (room !== null && params.get('host') === 'battleship') {
  import('./games/battleship/Remote.jsx').then(({ default: BattleshipRemote }) => root.render(<BattleshipRemote code={room.trim().toUpperCase()} />));
} else if (room !== null && params.get('host') === 'pyramid') {
  import('./games/pyramid/Remote.jsx').then(({ default: PyramidRemote }) => root.render(<PyramidRemote code={room.trim().toUpperCase()} />));
} else if (room !== null && params.get('host') === 'prophunt') {
  import('./games/prophunt/Remote.jsx').then(({ default: PropHuntRemote }) => root.render(<PropHuntRemote code={room.trim().toUpperCase()} />));
} else if (room !== null && params.get('host') === 'night') {
  import('./games/night/Remote.jsx').then(({ default: NightRemote }) => root.render(<NightRemote code={room.trim().toUpperCase()} />));
} else if (room !== null && params.get('host') === 'labyrinth') {
  import('./games/labyrinth/Remote.jsx').then(({ default: LabyrinthRemote }) => root.render(<LabyrinthRemote code={room.trim().toUpperCase()} />));
} else if (room !== null && params.get('host') === 'wallflowers') {
  import('./games/wallflowers/Remote.jsx').then(({ default: WallflowersRemote }) => root.render(<WallflowersRemote code={room.trim().toUpperCase()} />));
} else if (room !== null && params.get('host') === 'codenames') {
  import('./games/codenames/Remote.jsx').then(({ default: CodenamesRemote }) => root.render(<CodenamesRemote code={room.trim().toUpperCase()} />));
} else if (room !== null && params.get('host') === 'wavelength') {
  import('./games/wavelength/Remote.jsx').then(({ default: WavelengthRemote }) => root.render(<WavelengthRemote code={room.trim().toUpperCase()} />));
} else if (room !== null && params.get('host') === 'chain') {
  import('./games/chain/Remote.jsx').then(({ default: ChainRemote }) => root.render(<ChainRemote code={room.trim().toUpperCase()} />));
} else if (room !== null && params.get('host') === 'millionaire') {
  import('./games/millionaire/Remote.jsx').then(({ default: MillionaireRemote }) =>
    root.render(<MillionaireRemote code={room.trim().toUpperCase()} />)
  );
} else if (room !== null && params.get('host') === 'jeopardy') {
  import('./games/jeopardy/Remote.jsx').then(({ default: JeopardyRemote }) =>
    root.render(<JeopardyRemote code={room.trim().toUpperCase()} />)
  );
} else if (room !== null && params.get('host') !== null) {
  import('./games/feud/Remote.jsx').then(({ default: HostRemote }) =>
    root.render(<HostRemote code={room.trim().toUpperCase()} />)
  );
} else if (room !== null) {
  root.render(<PhoneEntry code={room.trim().toUpperCase()} />);
} else if (which && params.get('demo') === 'join') {
  // The join screen with a few people in it, to look at it without phones. Real ones can still scan the code.
  // &demo=join&phone: what a phone shows. It has joined this very page, so its arrows work.
  Promise.all([import('./shared/components/PhonesPanel.jsx'), import('./shared/phones/host.js')]).then(([{ default: PhonesPanel }, host]) => {
    host.syncGame(null, [], which);
    host.pretendPhones(['Ana', 'Ben', 'Cleo', 'Dan', 'Eva', 'Finn', 'Gus', 'Hope']);
    if (params.has('phone')) return root.render(<PhoneEntry code="DEMO" Line={host.PeerHere} />);
    host.startHost();
    root.render(<PhonesPanel game={which} teams={[]} onClose={() => (window.location.search = `?game=${which}`)} />);
  });
} else if (which === 'feud') {
  loading('Loading survey questions…');
  Promise.all([HERE ? import('./games/feud/Solo.jsx') : import('./games/feud/FeudApp.jsx'), import('./games/feud/content.js')]).then(async ([app, content]) => {
    await content.loadFeud();
    const FeudApp = app.default;
    root.render(
      <React.StrictMode>
        <FeudApp />
      </React.StrictMode>
    );
  });
} else if (which === 'millionaire') {
  loading('Loading questions…');
  Promise.all([import('./games/millionaire/MillionaireApp.jsx'), import('./games/millionaire/content.js')]).then(async ([app, content]) => {
    await content.loadMillionaire();
    const MillionaireApp = app.default;
    root.render(
      <React.StrictMode>
        <MillionaireApp />
      </React.StrictMode>
    );
  });
} else if (which === 'chain') {
  loading('Loading chains…');
  Promise.all([import('./games/chain/ChainApp.jsx'), import('./games/chain/content.js')]).then(async ([app, content]) => {
    await content.loadChains();
    const ChainApp = app.default;
    root.render(
      <React.StrictMode>
        <ChainApp />
      </React.StrictMode>
    );
  });
} else if (which === 'wavelength') {
  loading('Loading cards…');
  Promise.all([HERE ? import('./games/wavelength/Solo.jsx') : import('./games/wavelength/WavelengthApp.jsx'), import('./games/wavelength/content.js')]).then(async ([app, content]) => {
    await content.loadCards();
    const WavelengthApp = app.default;
    root.render(
      <React.StrictMode>
        <WavelengthApp />
      </React.StrictMode>
    );
  });
} else if (which === 'codenames') {
  loading('Loading words…');
  Promise.all([HERE ? import('./games/codenames/Solo.jsx') : import('./games/codenames/CodenamesApp.jsx'), import('./games/codenames/content.js')]).then(async ([app, content]) => {
    await content.loadWords();
    const CodenamesApp = app.default;
    root.render(
      <React.StrictMode>
        <CodenamesApp />
      </React.StrictMode>
    );
  });
} else if (which === 'labyrinth') {
  loading('Growing the labyrinth…');
  import('./games/labyrinth/LabyrinthApp.jsx').then(({ default: LabyrinthApp }) =>
    root.render(
      <React.StrictMode>
        <LabyrinthApp />
      </React.StrictMode>
    )
  );
} else if (which === 'wallflowers') {
  loading('Hanging the wallpaper…');
  import('./games/wallflowers/WallflowersApp.jsx').then(({ default: WallflowersApp }) =>
    root.render(
      <React.StrictMode>
        <WallflowersApp />
      </React.StrictMode>
    )
  );
} else if (which === 'prophunt') {
  loading('Moving the furniture…');
  import('./games/prophunt/PropHuntApp.jsx').then(({ default: PropHuntApp }) =>
    root.render(
      <React.StrictMode>
        <PropHuntApp />
      </React.StrictMode>
    )
  );
} else if (which === 'night') {
  loading('Lighting the lantern…');
  import('./games/night/NightApp.jsx').then(({ default: NightApp }) =>
    root.render(
      <React.StrictMode>
        <NightApp />
      </React.StrictMode>
    )
  );
} else if (which === 'bingo') {
  loading('Shuffling the cards…');
  // ?game=bingo&print=1: cards to print.
  const page = params.get('print') ? import('./games/bingo/PrintCards.jsx') : import('./games/bingo/BingoApp.jsx');
  page.then(({ default: BingoPage }) =>
    root.render(
      <React.StrictMode>
        <BingoPage />
      </React.StrictMode>
    )
  );
} else if (which === 'ladder') {
  loading('Setting up the ladder…');
  Promise.all([import('./games/ladder/LadderApp.jsx'), import('./games/ladder/content.js')]).then(async ([app, content]) => {
    await content.loadPairs();
    const LadderApp = app.default;
    root.render(
      <React.StrictMode>
        <LadderApp />
      </React.StrictMode>
    );
  });
} else if (which === 'battleship') {
  loading('Setting sail…');
  import('./games/battleship/BattleshipApp.jsx').then(({ default: BattleshipApp }) =>
    root.render(
      <React.StrictMode>
        <BattleshipApp />
      </React.StrictMode>
    )
  );
} else if (which === 'pyramid') {
  loading('Stacking the pyramid…');
  Promise.all([HERE ? import('./games/pyramid/Solo.jsx') : import('./games/pyramid/PyramidApp.jsx'), import('./games/pyramid/content.js')]).then(async ([app, content]) => {
    await content.loadPyramid();
    const PyramidApp = app.default;
    root.render(
      <React.StrictMode>
        <PyramidApp />
      </React.StrictMode>
    );
  });
} else if (which === 'jeopardy') {
  loading('Loading questions…');
  Promise.all([HERE ? import('./games/jeopardy/Solo.jsx') : import('./games/jeopardy/JeopardyApp.jsx'), import('./games/jeopardy/content.js')]).then(async ([app, content]) => {
    await content.loadContent();
    const JeopardyApp = app.default;
    root.render(
      <React.StrictMode>
        <JeopardyApp />
      </React.StrictMode>
    );
  });
} else {
  import('./shared/home/Home.jsx').then(({ default: Home }) => root.render(<Home />));
}
