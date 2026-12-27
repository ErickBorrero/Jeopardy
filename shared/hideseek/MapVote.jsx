// The vote on the map, right before every round of Wallflowers and Prop Hunt: on the TV, on the players' phones and on the
// host's phone. The rules are in rules.js (startVote). view: what the phones know about the game.
import { useEffect, useMemo } from 'react';
import { MAPS } from './index.js';
import { countVotes, justUp, voters } from './rules.js';
import { paintAhead } from './textures.js';
import { secs, useNow } from '../time.js';
import './mapvote.css';

// A picture of every map, for whoever can't read its name yet. How they're made: README.md in this folder. tidy: the one without
// the small things (Wallflowers puts those away).
const Picture = ({ id, big = false, tidy = false }) => <img src={`/maps/${big ? '' : 'small/'}${tidy ? 'tidy/' : ''}${id}.webp`} alt="" />;
const HOW = { votes: 'The most votes!', tie: 'It was a tie, so this one is picked at random.', nobody: 'Nobody voted, so this one is picked at random.' };
const nameOf = (id) => MAPS[id]?.name ?? '';

// isTidy: for which maps to show the picture without the small things.
const never = () => false;
export function VoteOnTV({ view, isTidy = never, onNext }) {
  const now = useNow(200);
  const { ballot, players, endsAt, round, rounds } = view;
  const next = (label) => (
    <button className="btn primary" disabled={justUp(view, now)} onClick={onNext}>
      {label} (Enter)
    </button>
  );
  if (ballot.pick != null) {
    const id = ballot.maps[ballot.pick];
    return (
      <div className="map-vote over">
        {/* The small one is there already, and the big one goes over it once it has come in. */}
        <Picture id={id} tidy={isTidy(id)} />
        <Picture id={id} tidy={isTidy(id)} big />
        <div className="map-won">
          <h1>{`${nameOf(id)}!`}</h1>
          <p>{HOW[ballot.how]}</p>
          {next('Go now')}
        </div>
      </div>
    );
  }
  const counts = countVotes(ballot);
  const who = voters(view);
  const voted = who.filter((i) => ballot.votes[i] != null).length;
  return (
    <div className="map-vote">
      <h1>🗳️ Vote for a map!</h1>
      <p className="map-round">
        Round {round + 1} of {rounds}. Tap the one you want on your phone.
      </p>
      <ol className="map-cards">
        {ballot.maps.map((id, k) => (
          <li key={id} className={counts[k] && counts[k] === Math.max(...counts) ? 'ahead' : ''}>
            <Picture id={id} tidy={isTidy(id)} />
            <b>
              {nameOf(id)}
              <span className="map-count">{counts[k]}</span>
            </b>
            <div className="map-fans">
              {who
                .filter((i) => ballot.votes[i] === k)
                .map((i) => (
                  <span key={i} style={{ '--me': players[i].color }}>
                    {players[i].name}
                  </span>
                ))}
            </div>
          </li>
        ))}
      </ol>
      <div className="map-foot">
        <span className={`map-clock ${endsAt - now < 6000 ? 'low' : ''}`}>{secs(endsAt - now)}</span>
        <span>{voted === who.length ? 'Everybody voted!' : `${voted} of ${who.length} voted`}</span>
        {next('Count the votes now')}
      </div>
    </div>
  );
}

// getMap: the game's own, for the map that won. While its picture is up, the phone paints that map's patterns.
export function VoteOnPhone({ game, send, getMap, isTidy = never }) {
  const { you: me, extra: view } = game;
  const skew = (game.got ?? Date.now()) - (game.now ?? Date.now());
  const clock = useMemo(() => () => Date.now() - skew, [skew]);
  const now = useNow(250, true, clock);
  const { ballot, endsAt } = view;
  const id = ballot.pick != null ? ballot.maps[ballot.pick] : null;
  const mine = ballot.votes[me];
  useEffect(() => (id ? paintAhead(getMap(id)) : undefined), [id, getMap]);
  if (id) {
    return (
      <div className="map-choices over">
        <div className="map-choice on">
          <Picture id={id} tidy={isTidy(id)} />
          <b>{`${nameOf(id)}!`}</b>
        </div>
        <p className="phone-msg">{mine === ballot.pick && ballot.how === 'votes' ? 'Your pick won! 🎉 Get ready…' : 'Get ready…'}</p>
      </div>
    );
  }
  return (
    <div className="map-choices">
      <div className="map-ask">
        <b>🗳️ Vote for a map!</b>
        <span className={`map-clock ${endsAt - now < 6000 ? 'low' : ''}`}>{secs(endsAt - now)}</span>
      </div>
      {ballot.maps.map((m, k) => (
        <button
          key={m}
          type="button"
          className={`map-choice ${mine === k ? 'on' : ''}`}
          aria-pressed={mine === k}
          onClick={() => {
            navigator.vibrate?.(15);
            send({ type: 'player', action: 'map', arg: k });
          }}
        >
          <Picture id={m} tidy={isTidy(m)} />
          <b>
            {mine === k && '✓ '}
            {nameOf(m)}
          </b>
        </button>
      ))}
      <p className="muted">{mine == null ? 'Tap the one you want' : 'You can still change your mind'}</p>
    </div>
  );
}

export function VoteOnRemote({ view, now, onNext }) {
  const { ballot } = view;
  const counts = countVotes(ballot);
  const who = voters(view);
  const over = ballot.pick != null;
  return (
    <>
      <p className="phone-msg">{over ? `${nameOf(ballot.maps[ballot.pick])}!` : `Everybody votes for a map: ${secs(view.endsAt - now)}`}</p>
      <ul className="map-tally">
        {ballot.maps.map((id, k) => (
          <li key={id} className={over && k === ballot.pick ? 'won' : ''}>
            <span>{nameOf(id)}</span>
            <b>{counts[k]}</b>
          </li>
        ))}
      </ul>
      <p className="muted">{over ? HOW[ballot.how] : `${who.filter((i) => ballot.votes[i] != null).length} of ${who.length} voted`}</p>
      <button className="btn primary remote-big" disabled={justUp(view, now)} onClick={onNext}>
        {over ? 'Go now' : 'Count the votes now'}
      </button>
    </>
  );
}
