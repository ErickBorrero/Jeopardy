// The game that's been picked, in the closet or by the wheel: its picture, what it is, and the two ways to play it. On a
// phone, playing right there comes first.
import { onPhone, onTv, picture, smallPicture } from './games.js';

const Tv = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="2.5" y="4" width="19" height="13" rx="2.5" />
    <path d="M8 21h8" />
  </svg>
);
const Go = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M6 4.2c0-1 1.1-1.6 2-1.1l12 7.8c.8.5.8 1.7 0 2.2l-12 7.8c-.9.5-2-.1-2-1.1z" />
  </svg>
);

// The small picture is here already, so it fills in until the big one has arrived.
const arrived = (e) => (e.currentTarget.style.backgroundImage = 'none');

export default function Picked({ game, upright }) {
  return (
    <>
      <img key={game.id} className="hm-toy" src={picture(game)} alt="" style={{ backgroundImage: `url(${smallPicture(game)})` }} onLoad={arrived} />
      <div className="hm-about">
        <h2>{game.name}</h2>
        <p>{game.blurb}</p>
        {upright ? (
          <div className="hm-play">
            <a className="hm-play-first" href={onPhone(game)}>
              <b>
                <Go /> Play on this phone
              </b>
              <small>{game.phone}</small>
            </a>
            <a className="hm-play-second" href={onTv(game)}>
              Open it for the TV
            </a>
          </div>
        ) : (
          <div className="hm-play">
            <a className="hm-play-first" href={onTv(game)}>
              <Tv /> Play on the TV
            </a>
            <a className="hm-play-second" href={onPhone(game)} title={game.phone}>
              <Go /> Play solo
            </a>
          </div>
        )}
      </div>
    </>
  );
}
