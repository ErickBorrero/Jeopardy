// Pieces the TV, the phones and the host remote share.
import { useEffect, useRef, useState } from 'react';
import config from './config.json';
import { POWERS, SHIPS, SPECIALS, cellName, forAll, inTeams, isKids, lastChance, leadMs, same } from './game.js';
import { HERE } from '../../shared/play.js';
import { bringBack3D } from '../../shared/start3d.js';
import { secs, useNow } from '../../shared/time.js';

// Side views of the ships, for the "what's still afloat" lists. 20 wide per square.
const SHAPES = {
  carrier: 'M1 11h98l-7 9H8zM52 11V5h3V1h2v4h9v6z',
  battleship: 'M1 12h13V9h9v3h8V8h6V3h4v5h3V1h7v7h5v4h5V9h9v3h9l-5 8H6z',
  destroyer: 'M1 12h12V9h8V6h5V1h2v5h6l3 6h22l-6 8H5z',
  submarine: 'M3 15q3-4 12-4h12V5h2V2h1v3h6v6h15q8 1 8 5t-8 4H12q-7 0-9-5z',
  patrol: 'M1 13h9V9h5V4h1v5h5l3 4h15l-5 7H4z',
};
export function ShipIcon({ type, sunk = false, title }) {
  const w = SHIPS[type].len * 20;
  return (
    <svg className={`bs-ship ${sunk ? 'sunk' : ''}`} viewBox={`0 0 ${w} 22`} style={{ '--len': SHIPS[type].len }} role="img" aria-label={title ?? `${SHIPS[type].name}${sunk ? ', sunk' : ''}`}>
      <path d={SHAPES[type]} />
      {sunk && <path className="x" d={`M4 3L${w - 4} 20M4 20L${w - 4} 3`} />}
    </svg>
  );
}
export const FleetIcons = ({ ships }) => (
  <span className="bs-fleet">
    {ships.map((s, k) => (
      <ShipIcon key={k} type={s.type} sunk={s.sunk} />
    ))}
  </span>
);

// With a flat board: why it's flat, and how to get 3D back. It says so once, and leaves by itself.
let told = false;
export function FlatNote({ why }) {
  const [open, setOpen] = useState(!told);
  useEffect(() => {
    told = true;
    const id = setTimeout(() => setOpen(false), 40000);
    return () => clearTimeout(id);
  }, []);
  if (!open) return null;
  return (
    <div className="bs-flat-note" role="status">
      <span>
        <b>This browser isn’t drawing 3D, so here’s the flat board.</b> {bringBack3D(why)}
      </span>
      <button type="button" className="btn small" onClick={() => setOpen(false)}>
        OK
      </button>
    </div>
  );
}

const You = (n) => n === 'You';
const poss = (n) => (You(n) ? 'your' : `${n}’s`);
const them = (n) => (You(n) ? 'you' : n);
const start = (s) => s[0].toUpperCase() + s.slice(1);

// The time that's left to aim. Only there while there is a clock, so it never starts out with the time of an earlier one.
export function Clock({ endsAt, clock, icon = '' }) {
  const left = Math.max(0, endsAt - useNow(200, true, clock));
  return (
    <i className={`bs-clock ${left < 6000 ? 'low' : ''}`}>
      {icon}
      {secs(left)}
    </i>
  );
}

// A pair has an & in its name already. pairs: these are people from different pairs, so an & would make them look like one.
export const nameList = (names, pairs = false) => (names.length > 1 ? `${names.slice(0, -1).join(', ')} ${pairs || names.some((n) => n.includes(' & ')) ? 'and' : '&'} ${names[names.length - 1]}` : names[0]);

// Who everybody is waiting for: the sides, or with whole teams at once the people in them who still have to fire.
export const waitingNames = (view, me = null) => view.waiting.flatMap((i) => Object.keys(view.sides[i].left ?? {}).concat(Object.keys(view.sides[i].left ?? {}).length ? [] : [view.sides[i].name])).filter((n) => !same(n, me));
// …on one line. A whole crowd is only counted.
export const waitingLine = (view, me = null) => {
  const names = waitingNames(view, me);
  return names.length > 5 ? `${names.length} players` : names.join(', ');
};

// How it ended, in words. me: whose phone it's on (null: the TV and the host remote).
export function outcome(view, me = null) {
  const names = view.winners.map((i) => view.sides[i].name);
  if (!names.length) return 'Battle over';
  const mine = view.winners.includes(me);
  if (names.length > 1) return mine ? 'It’s a draw!' : `It’s a draw: ${nameList(names)}`;
  if (mine) return 'You rule the sea! 🏆';
  return me == null ? `${names[0]} rule${view.pairs && view.sides[view.winners[0]].members.length > 1 ? '' : 's'} the sea!` : `${names[0]} won`;
}

// While a sunk fleet has its last shot: what's riding on it. null when it can't change who wins.
export function atStake(view, me = null) {
  const last = lastChance(view);
  if (last == null) return null;
  if (last === me) return 'If it sinks the rest of your fleet, it’s a draw.';
  return `Sink ${view.sides[last].name} too, and it’s a draw!`;
}

// What a landed shot did, in words. me: whose phone it's on (null: the TV).
export function describe(view, shot, me = null) {
  const name = (i) => (i === me ? 'You' : view.sides[i].name);
  const who = view.teams && shot.by ? shot.by : name(shot.from);
  const target = name(shot.to);
  const hits = shot.cells?.filter(([, h]) => h).length ?? 0;
  if (shot.kind === 'radar') return { tone: 'scan', text: `📡 ${who} scanned ${poss(target)} ocean` };
  if (shot.kind === 'scorched' && !hits) return { tone: 'miss', text: `☄️ ${start(poss(who))} Scorched Earth hit nothing but water` };
  if (shot.sunk?.length) return { tone: 'sunk', text: `💥 ${who} sank ${poss(target)} ${shot.sunk.map((s) => SHIPS[s.type].name).join(' and ')}!` };
  // The square that was hit. For a big bomb or a torpedo that's often not the one it was aimed at.
  const at = cellName(view, shot.cells?.find(([, h]) => h)?.[0] ?? shot.cell);
  if (shot.kind === 'scorched') return { tone: 'hit', text: `☄️ ${who} scorched ${them(target)}: ${hits} hit${hits === 1 ? '' : 's'}!` };
  if (hits > 1) return { tone: 'hit', text: `🔥 ${who} hit ${them(target)} ${hits} times!` };
  if (hits) return { tone: 'hit', text: `🔥 Hit! ${who} got ${them(target)} at ${at}` };
  return { tone: 'miss', text: shot.kind === 'torpedo' ? `💦 ${start(poss(who))} torpedo found nothing` : `💦 ${who} missed${shot.kind === 'bomb' ? ' with the big bomb' : ''} at ${at}` };
}

// The news of one team's shots: who sank and hit what, a line each, and everybody who missed on one line.
// me, by: whose phone it's on, and their name (null: the TV).
export function teamNews(view, shots, me = null, by = null) {
  const lines = [];
  const names = {}; // { hit: { name: [squares] }, miss: … }
  const who = (s) => (same(s.by, by) && s.from === me ? 'You' : (s.by ?? view.sides[s.from].name));
  for (const s of shots) {
    const hits = s.cells?.filter(([, h]) => h).length ?? 0;
    if (s.kind === 'radar' || s.kind === 'scorched' || s.sunk.length) {
      const d = describe({ ...view, teams: true }, { ...s, by: who(s) }, me);
      lines.push({ ...d, tone: d.tone });
      continue;
    }
    const at = cellName(view, s.cells.find(([, h]) => h)?.[0] ?? s.cell);
    const kind = hits ? 'hit' : 'miss';
    ((names[kind] ??= {})[who(s)] ??= []).push(hits > 1 ? `${at} ×${hits}` : at);
  }
  const { hit, miss } = names;
  const youFirst = (list) => list.sort(([a], [b]) => You(b) - You(a));
  if (hit) {
    const all = youFirst(Object.entries(hit)).map(([n, at]) => [n, at.join(' and ')]);
    const mine = shots[0].to === me;
    lines.push({ tone: 'hit', text: all.length === 1 ? `🔥 ${all[0][0]} hit ${mine ? 'you at ' : ''}${all[0][1]}` : `🔥 ${mine ? 'You were hit' : 'Hits'}: ${all.map((x) => x.join(' ')).join(', ')}` });
  }
  if (miss) lines.push({ tone: 'miss', text: `💦 ${nameList(youFirst(Object.entries(miss)).map(([n, at]) => (at.length > 1 ? `${n} (${at.length})` : n)), view.pairs)} missed` });
  const order = ['sunk', 'hit', 'scan', 'miss'];
  return lines.sort((a, b) => order.indexOf(a.tone) - order.indexOf(b.tone));
}

// The ships that these shots sank: [{ to, from: [sides], ships: [names], by: [who] }]. With six fleets around, a few people often hit the last
// square of the same ship. They all sank it, and it's one line of news and not one for each of them.
export function sinkings(shots, who) {
  const down = {};
  for (const s of shots)
    for (const x of s.sunk ?? []) {
      const it = (down[`${s.to}:${x.type}:${x.x}:${x.y}`] ??= { to: s.to, from: [], ships: [SHIPS[x.type].name], by: [] });
      if (!it.by.includes(who(s))) it.by.push(who(s));
      if (!it.from.includes(s.from)) it.from.push(s.from);
    }
  const out = [];
  for (const it of Object.values(down)) {
    it.by.sort((a, b) => You(b) - You(a));
    const twin = out.find((o) => o.to === it.to && o.by.join() === it.by.join());
    if (twin) twin.ships.push(...it.ships);
    else out.push(it);
  }
  return out;
}

// The same in a few words, for the TV with up to six oceans: it's under a heading that says whose ocean it is.
export function oceanNews(view, shots) {
  const by = (s) => s.by ?? view.sides[s.from].name;
  const lines = sinkings(shots, by).map((d) => ({ tone: 'sunk', text: `💥 ${nameList(d.by, true)} sank the ${d.ships.join(' and the ')}!` }));
  const names = {};
  for (const s of shots.filter((x) => !x.sunk?.length)) {
    const who = by(s);
    const hits = s.cells?.filter(([, h]) => h).length ?? 0;
    const at = s.cells?.find(([, h]) => h)?.[0] ?? s.cell;
    if (s.kind === 'radar') lines.push({ tone: 'scan', text: `📡 ${who}` });
    else if (s.kind === 'scorched') lines.push({ tone: hits ? 'hit' : 'miss', text: `☄️ ${who}: ${hits ? `${hits} hit${hits === 1 ? '' : 's'}!` : 'only water'}` });
    else ((names[hits ? 'hit' : 'miss'] ??= {})[who] ??= []).push(`${cellName(view, at)}${hits > 1 ? ` ×${hits}` : ''}`);
  }
  const { hit, miss } = names;
  if (hit) lines.push({ tone: 'hit', text: `🔥 ${Object.entries(hit).map(([n, list]) => `${n} ${list.join(' and ')}`).join(', ')}` });
  if (miss) lines.push({ tone: 'miss', text: `💦 ${Object.entries(miss).map(([n, list]) => (list.length > 1 ? `${n} (${list.length})` : n)).join(', ')}` });
  const order = ['sunk', 'hit', 'scan', 'miss'];
  return lines.sort((a, b) => order.indexOf(a.tone) - order.indexOf(b.tone));
}

// …and on the phone of somebody who has a partner: what the two of them did, who fired at them, and what sank anywhere else.
export function pairNews(view, shots, me, by) {
  const who = (s) => (s.from === me && same(s.by, by) ? 'You' : (s.by ?? view.sides[s.from].name));
  const down = sinkings(shots, who).map((d) => ({
    tone: 'sunk',
    ours: d.to === me || d.from.includes(me),
    text: `💥 ${nameList(d.by, true)} sank ${poss(d.to === me ? 'You' : view.sides[d.to].name)} ${d.ships.join(' and ')}!`,
  }));
  const rest = shots.filter((s) => !s.sunk?.length);
  const ours = rest.filter((s) => s.from === me).sort((a, b) => You(who(b)) - You(who(a))).map((s) => describe(view, { ...s, by: who(s) }, me));
  const line = ({ tone, text }) => ({ tone, text });
  return [...down.filter((d) => d.ours).map(line), ...ours, ...teamNews(view, rest.filter((s) => s.to === me), me, by), ...down.filter((d) => !d.ours).map(line)];
}

// How many shots of this volley have landed on the screen so far.
export function useLanded({ phase, volley }) {
  const [shown, setShown] = useState(0);
  const id = phase === 'land' ? volley?.id : null;
  const latest = useRef(volley);
  latest.current = volley;
  useEffect(() => {
    setShown(0);
    if (!id) return undefined;
    const timers = latest.current.shots.map((_, k) => setTimeout(() => setShown(k + 1), leadMs(latest.current, k) + 60));
    return () => timers.forEach(clearTimeout);
  }, [id]);
  return id ? shown : 0;
}

// Whole teams at once: it takes a few seconds until the last shot has landed, and nobody should know before that what went down.
// The sides as they are after this many shots.
export function sidesSoFar({ phase, volley, sides }, landed) {
  const coming = phase === 'land' && volley?.salvo ? volley.shots.slice(landed) : [];
  if (!coming.length) return sides;
  // Two pairs can sink the same ship together: it's down with the first of them.
  const sinks = (list, i, x) => list.some((s) => s.to === i && s.sunk.some((y) => y.type === x.type && y.x === x.x && y.y === x.y));
  const there = volley.shots.slice(0, landed);
  return sides.map((side, i) => ({
    ...side,
    out: volley.lost.includes(i) ? null : side.out,
    ships: side.ships.map((x) => (sinks(coming, i, x) && !sinks(there, i, x) ? { type: x.type, sunk: false } : x)),
  }));
}

// The news of a volley, one line at a time as each shot lands. by: the player whose phone it is. columns: how many oceans
// the TV has next to each other.
export function News({ view, me = null, by = null, className = '', columns = 1 }) {
  const { volley } = view;
  const shown = useLanded(view);
  if (view.phase !== 'land' || !volley) return null;
  if (volley.pairs) return <PairNews view={view} shown={shown} me={me} by={by} className={className} columns={columns} />;
  if (volley.salvo) {
    // Two teams, two columns on the TV: each ocean's news is right under it. A phone has them one below the other.
    const landed = volley.shots.slice(0, shown);
    return (
      <div className={`bs-news salvo ${className}`} role="status">
        {view.sides.map((side, i) => {
          const shots = landed.filter((s) => s.to === i);
          return (
            <div key={i} style={{ '--me': side.color }}>
              {shots.length > 0 && teamNews(view, shots, me, by).map((d) => (
                <p key={d.text} className={d.tone}>
                  {d.text}
                </p>
              ))}
              {shown === volley.shots.length && volley.lost.includes(i) && <p className="lost">☠️ {i === me ? 'Your' : `${side.name}’s`} whole fleet is gone!</p>}
            </div>
          );
        })}
      </div>
    );
  }
  return (
    <div className={`bs-news ${className}`} role="status">
      {volley.shots.slice(0, shown).map((s, k) => {
        // With many fleets, a phone only gets the news that matters to its player. The TV has the rest.
        if (me != null && volley.shots.length > 2 && s.from !== me && s.to !== me && !s.sunk.length) return null;
        const d = describe(view, s, me);
        return (
          <p key={k} className={d.tone}>
            {d.text}
          </p>
        );
      })}
      {shown === volley.shots.length && volley.lost.map((i) => (
        <p key={`x${i}`} className="lost">
          ☠️ {i === me ? 'Your' : `${view.sides[i].name}’s`} whole fleet is gone!
        </p>
      ))}
      {shown === volley.shots.length && volley.refresh && (me == null || view.sides[me].out == null) && <p className="scan">⚡ {me == null ? 'Everyone still afloat gets' : 'You get'} specials back!</p>}
    </div>
  );
}

// Teams of two: up to twelve shots at six oceans. The TV has a box for every ocean something happened in, in the order the
// oceans are in. A phone only gets what matters to its two players.
function PairNews({ view, shown, me, by, className, columns }) {
  const { volley, sides } = view;
  const done = shown === volley.shots.length;
  const landed = volley.shots.slice(0, shown);
  const back = done && volley.refresh && (me == null || sides[me].out == null) && <p className="scan">⚡ {me == null ? 'Everyone still afloat gets' : sides[me].members.length > 1 ? 'You two get' : 'You get'} specials back!</p>;
  if (me != null)
    return (
      <div className={`bs-news ${className}`} role="status">
        {pairNews(view, landed, me, by).map((d, k) => (
          <p key={`${k}${d.text}`} className={d.tone}>
            {d.text}
          </p>
        ))}
        {done && volley.lost.map((i) => (
          <p key={`x${i}`} className="lost">
            ☠️ {i === me ? 'Your' : `${sides[i].name}’s`} whole fleet is gone!
          </p>
        ))}
        {back}
      </div>
    );
  const rows = Array.from({ length: Math.ceil(sides.length / columns) }, (_, r) => sides.map((_, i) => i).slice(r * columns, (r + 1) * columns));
  return (
    <div className="bs-news pairs" role="status" style={{ '--cols': columns }}>
      {back}
      {rows.map((row, r) => (
        <div className="row" key={r}>
          {row.map((i) => {
            const news = oceanNews(view, landed.filter((s) => s.to === i));
            const lost = done && volley.lost.includes(i);
            return (
              <div key={i} style={{ '--me': sides[i].color }} className={news.length ? 'on' : ''}>
                {news.length > 0 && <b>{sides[i].name}</b>}
                {lost && <p className="lost">☠️ The whole fleet is gone!</p>}
                {news.map((d) => (
                  <p key={d.text} className={d.tone}>
                    {d.text}
                  </p>
                ))}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

export function howTo(view) {
  const { settings: s } = view;
  const kids = isKids(view);
  const all = s.turns === 'all';
  const { pairs } = view;
  const many = forAll(s); // every fleet for itself
  const team = view.salvo > 0 && !pairs;
  const counts = view.sides.map((x) => x.members.length);
  const alone = pairs && view.salvo > 1 && counts.includes(1);
  const uneven = team && counts.every((k) => k > 0) && Math.min(...counts) < Math.max(...counts);
  return {
    title: 'How to play Battleship',
    tagline: 'Find their ships before they find yours!',
    steps: [
      { icon: '🫣', title: 'Hide your ships', text: `${HERE ? 'Drag' : 'On your phone, drag'} a ship to move it and tap it to turn it. Or press Shuffle.${HERE ? '' : ' Don’t let anyone see your phone!'}` },
      { icon: '🎯', title: 'Take aim', text: `Tap a square ${many ? 'in anyone’s ocean' : 'in the other ocean'}${kids ? ' (find it by its pictures)' : ''}, then press FIRE. ${team ? 'Everybody on both teams aims at the same time, and all the missiles fly together.' : all ? 'Everybody aims at the same time, and all the missiles fly together.' : pairs ? 'Each pair gets one shot, then it’s the next pair’s turn.' : 'You get one shot, then it’s the other side’s turn.'}` },
      { icon: '🔥', title: 'Hit or miss?', text: 'Fire means you hit something: try the squares next to it. A white buoy means only water.' },
      { icon: '🚢', title: 'Sink them all', text: `A ship goes down when every one of its squares is hit. ${many ? 'The last fleet afloat wins!' : 'Sink the whole fleet to win!'}` },
      ...(pairs
        ? [{ icon: '🤝', title: 'Two of you, one fleet', text: `You hide it together, and ${all ? 'you both fire in every round, at the same ocean or at two different ones. You can’t both fire at the same square.' : 'you take turns firing. Not your turn? Tap a square to show your partner where you’d aim.'}${alone ? ' No partner? Then you fire twice.' : ''}` }]
        : team
          ? [{ icon: '👥', title: 'One big fleet per team', text: `You all hide it together, and everybody fires in every round. Two of you can’t fire at the same square.${uneven ? ` Both teams get ${view.salvo} shots a round, so on the smaller team somebody gets to fire twice.` : ''}` }]
          : s.who === 'teams'
            ? [{ icon: '👥', title: 'One fleet per team', text: 'Teammates take turns firing. Not your turn? Tap a square to show your teammate where you’d aim.' }]
            : []),
      ...(s.powers ? [{ icon: '⚡', title: 'Specials', text: `Use one instead of a normal shot. ${SPECIALS.map((k) => `${POWERS[k].icon} ${POWERS[k].name}: ${POWERS[k].text}`).join(' ').replace('Only your phone gets', pairs ? 'Only the two of you get' : inTeams(s) ? 'Only your team gets' : 'Only your phone gets')}${pairs ? ` The two of you share ${SPECIALS.map((k) => `${config.teamPowers[k]} ${POWERS[k].icon}`).join(', ')}, and when a fleet goes down, you get up to ${config.refresh} used ones back.` : many ? ` When a fleet goes down, everyone left gets up to ${config.refresh} used specials back.` : s.who === 'teams' ? ` Your team shares ${SPECIALS.map((k) => `${config.teamPowers[k]} ${POWERS[k].icon}`).join(', ')}.` : ''}` }] : []),
      ...(s.scorched ? [{ icon: POWERS.scorched.icon, title: 'Scorched Earth', text: `Down to the last square of your last ship? Then your next shot has to be this one: it bombs ${config.scorchedLines} whole rows or columns, and you pick which. You only get it once.${team ? ' One of your team gets to fire it, and the others fire as usual.' : pairs && all ? ' One of you gets to fire it, and the other one fires as usual.' : ''} If you’re sunk first, you still fire it as a parting shot. If that sinks the last fleet too, it’s a draw!` }] : []),
    ],
    tips: [kids ? 'After a hit, the squares worth trying next glow gold.' : 'Ships can touch each other, so two hits side by side may be two ships.', ...(HERE ? [] : ['The TV never shows where a ship is hiding, so everyone can watch it.'])],
  };
}

export const accuracy = (s) => (s.fired ? `${s.hits} hit${s.hits === 1 ? '' : 's'} in ${s.fired} shot${s.fired === 1 ? '' : 's'}` : 'Never fired');
