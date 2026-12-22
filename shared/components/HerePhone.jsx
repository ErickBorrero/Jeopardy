// Playing right on a phone (?play=phone): shows a game's own phone screen inside the page that runs
// the game, joined together without any connection. The rest of the props go to the screen.
//
//   <HerePhone screen={LabyrinthPhone} onLeave={…} />   onLeave: a ✕ over a full-screen game
import { useEffect, useRef, useState } from 'react';
import { playHere } from '../phones/host.js';

export default function HerePhone({ screen: Screen, onLeave, ...rest }) {
  const [game, setGame] = useState(null);
  const live = useRef({ last: null, hear: null });
  const phone = useRef(null);
  useEffect(() => {
    phone.current = playHere((msg) => {
      if (msg.type === 'live') {
        live.current.last = msg.data;
        live.current.hear?.(msg.data);
      } else if (msg.type === 'state') setGame({ ...msg, got: Date.now() });
    });
    return () => phone.current.stop();
  }, []);
  const send = useRef((msg) => phone.current?.send(msg)).current;
  if (!game?.teams.length) return null;
  return (
    <>
      <Screen game={game} send={send} live={live.current} head={null} onChangePlayer={() => {}} {...rest} />
      {onLeave && (
        <button type="button" className="here-leave" onClick={onLeave} aria-label="Leave the game">
          ✕
        </button>
      )}
    </>
  );
}
