// First screen: pick tonight's game. Every game is a box in the closet, and the drawer at the bottom opens the prize
// wheel, for when nobody can decide.
import { useEffect, useState } from 'react';
import Closet from './Closet.jsx';
import Wheel from './Wheel.jsx';
import './home.css';

// Higher than it's wide: a phone. Anything else gets the TV's closet.
const UPRIGHT = '(max-aspect-ratio: 1/1)';

const here = () => window.location.hash.slice(1);

export default function Home() {
  // What's behind the # in the address: "wheel", or the game that's out of the closet.
  const [spot, setSpot] = useState(here);
  const [upright, setUpright] = useState(() => window.matchMedia(UPRIGHT).matches);
  useEffect(() => {
    const media = window.matchMedia(UPRIGHT);
    const onTurn = () => setUpright(media.matches);
    const onMove = () => setSpot(here());
    media.addEventListener('change', onTurn);
    window.addEventListener('popstate', onMove);
    window.addEventListener('hashchange', onMove);
    return () => {
      media.removeEventListener('change', onTurn);
      window.removeEventListener('popstate', onMove);
      window.removeEventListener('hashchange', onMove);
    };
  }, []);

  // open: a step further, so that the browser's back button comes back here. swap: the same step, with something else.
  const open = (to) => {
    window.history.pushState({ home: true }, '', `#${to}`);
    setSpot(to);
  };
  const swap = (to) => {
    window.history.replaceState(window.history.state, '', to ? `#${to}` : window.location.pathname + window.location.search);
    setSpot(to);
  };
  const back = () => (window.history.state?.home ? window.history.back() : swap(''));

  return (
    <div className={`hm ${upright ? 'hm-phone' : 'hm-tv'}`}>
      {spot === 'wheel' ? <Wheel upright={upright} back={back} /> : <Closet upright={upright} out={spot} open={open} swap={swap} back={back} />}
    </div>
  );
}
