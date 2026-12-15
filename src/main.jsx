import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import PhoneEntry from './components/BuzzerPhone.jsx';
import GameMenu from './components/GameMenu.jsx';
import { loadContent } from './content.js';
import './styles.css';

const root = createRoot(document.getElementById('root'));
const params = new URLSearchParams(window.location.search);

// Phones open the same site with ?room=CODE and get the buzzer page instead of the game.
// The host remotes add &host=jeopardy (Jeopardy), &host=millionaire (Millionaire), &host=chain (Chain Reaction),
// &host=wavelength (Wavelength), &host=codenames (Codenames),
// &host=labyrinth (Labyrinth), &host=bingo (Bingo) or &host=1 (Family Feud).
const room = params.get('room');
// Which game: ?game=jeopardy, ?game=feud, ?game=millionaire, ?game=chain, ?game=wavelength, ?game=codenames, ?game=labyrinth or ?game=bingo. Without it, the menu is shown.
const which = params.get('game');

const loading = (text) => root.render(<div className="loading">{text}</div>);

if (room !== null && params.get('host') === 'bingo') {
  import('./bingo/Remote.jsx').then(({ default: BingoRemote }) => root.render(<BingoRemote code={room.trim().toUpperCase()} />));
} else if (room !== null && params.get('host') === 'labyrinth') {
  import('./labyrinth/Remote.jsx').then(({ default: LabyrinthRemote }) => root.render(<LabyrinthRemote code={room.trim().toUpperCase()} />));
} else if (room !== null && params.get('host') === 'codenames') {
  import('./codenames/Remote.jsx').then(({ default: CodenamesRemote }) => root.render(<CodenamesRemote code={room.trim().toUpperCase()} />));
} else if (room !== null && params.get('host') === 'wavelength') {
  import('./wavelength/Remote.jsx').then(({ default: WavelengthRemote }) => root.render(<WavelengthRemote code={room.trim().toUpperCase()} />));
} else if (room !== null && params.get('host') === 'chain') {
  import('./chain/Remote.jsx').then(({ default: ChainRemote }) => root.render(<ChainRemote code={room.trim().toUpperCase()} />));
} else if (room !== null && params.get('host') === 'millionaire') {
  import('./millionaire/Remote.jsx').then(({ default: MillionaireRemote }) =>
    root.render(<MillionaireRemote code={room.trim().toUpperCase()} />)
  );
} else if (room !== null && params.get('host') === 'jeopardy') {
  import('./components/JeopardyRemote.jsx').then(({ default: JeopardyRemote }) =>
    root.render(<JeopardyRemote code={room.trim().toUpperCase()} />)
  );
} else if (room !== null && params.get('host') !== null) {
  import('./feud/HostRemote.jsx').then(({ default: HostRemote }) =>
    root.render(<HostRemote code={room.trim().toUpperCase()} />)
  );
} else if (room !== null) {
  root.render(<PhoneEntry code={room.trim().toUpperCase()} />);
} else if (which === 'feud') {
  loading('Loading survey questions…');
  Promise.all([import('./feud/FeudApp.jsx'), import('./feud/content.js')]).then(async ([app, content]) => {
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
  Promise.all([import('./millionaire/MillionaireApp.jsx'), import('./millionaire/content.js')]).then(async ([app, content]) => {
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
  Promise.all([import('./chain/ChainApp.jsx'), import('./chain/content.js')]).then(async ([app, content]) => {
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
  Promise.all([import('./wavelength/WavelengthApp.jsx'), import('./wavelength/content.js')]).then(async ([app, content]) => {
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
  Promise.all([import('./codenames/CodenamesApp.jsx'), import('./codenames/content.js')]).then(async ([app, content]) => {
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
  import('./labyrinth/LabyrinthApp.jsx').then(({ default: LabyrinthApp }) =>
    root.render(
      <React.StrictMode>
        <LabyrinthApp />
      </React.StrictMode>
    )
  );
} else if (which === 'bingo') {
  loading('Shuffling the cards…');
  // ?game=bingo&print=1: cards to print.
  const page = params.get('print') ? import('./bingo/PrintCards.jsx') : import('./bingo/BingoApp.jsx');
  page.then(({ default: BingoPage }) =>
    root.render(
      <React.StrictMode>
        <BingoPage />
      </React.StrictMode>
    )
  );
} else if (which === 'jeopardy') {
  loading('Loading questions…');
  loadContent().then(() =>
    root.render(
      <React.StrictMode>
        <App />
      </React.StrictMode>
    )
  );
} else {
  root.render(<GameMenu />);
}
