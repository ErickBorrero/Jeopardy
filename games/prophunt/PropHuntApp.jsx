// Prop Hunt on the TV. The rules are in game.js, the things and where they stand in place.js, and the 3D side in world.js;
// this file runs the rounds (where everyone is, whistles, zaps, the clock, the computer players) and draws the TV's screens.
//
// Host keys:  Enter: next step · A: auto camera · C: security cameras · 1–9, 0: that player's view (seekers)
//             ← →: next camera or hiding spot · ?: how to play
import { useCallback, useEffect, useRef, useState } from 'react';
import config from './config.json';
import * as G from './game.js';
import { MAPS, getMap, placeFor, someMaps } from '../../shared/hideseek/index.js';
import FirstSeekers from '../../shared/hideseek/FirstSeekers.jsx';
import { VoteOnTV } from '../../shared/hideseek/MapVote.jsx';
import { roomAt } from '../../shared/hideseek/map.js';
import { Trail, eyes, glide, lasted } from '../../shared/hideseek/moves.js';
import { aThing, bareOf, packLoose, placeOf, reaches, settle, shuffle } from './place.js';
import { hearWhistle, hiderStep, plan, seekerStep } from './bots.js';
import { Stage, lookFrom, viewOf } from './world.js';
import { pack, unpack } from './actor.js';
import { loop, play as playSoundHere, volumeOf } from './sounds.js';
import { isMuted, playSound, setMuted } from '../../shared/sounds.js';
import { buzzersWanted, onPlayer, onRemote, pieceOf, removePhone, sendLiveTo, setHostInfo, startHost, syncGame, useBuzzHost } from '../../shared/phones/host.js';
import { playerColors } from '../../shared/phones/pawns.js';
import PhonesPanel from '../../shared/components/PhonesPanel.jsx';
import HowToPlay from '../../shared/components/HowToPlay.jsx';
import Celebration from '../../shared/components/Celebration.jsx';
import MusicCredit from '../../shared/components/MusicCredit.jsx';
import { RemovedPhones, phoneNames } from '../../shared/components/TeamPicker.jsx';
import { winLine } from '../../shared/format.js';
import { secs, useNow } from '../../shared/time.js';
import HereBar from '../../shared/components/HereBar.jsx';
import HerePhone from '../../shared/components/HerePhone.jsx';
import PhoneStart from '../../shared/components/PhoneStart.jsx';
import { HERE, firstTime, saveKey, useAway } from '../../shared/play.js';
import { bringBack3D, start3D, watch3D } from '../../shared/start3d.js';
import PropHuntPhone from './Phone.jsx';
import './prophunt.css';

const SAVE_KEY = saveKey('prophunt-save-v1');
// Right on a phone, the phone's own screen makes some of the sounds: don't play those twice.
const play = (name, opt) => {
  if (!HERE || !['zap', 'miss', 'hit', 'found'].includes(name)) playSoundHere(name, opt);
};
const SETTINGS_KEY = 'prophunt-settings-v1';
const BOTS = ['🤖 Bolt', '🤖 Pixel', '🤖 Gizmo', '🤖 Widget', '🤖 Sprocket', '🤖 Dash'];
const medal = (k) => ['🥇', '🥈', '🥉'][k] ?? `${k + 1}.`;
const hexRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

// Test screens: /?game=prophunt&demo=vote | hide | seek | round | over (nobody has a phone, never saved). Add &map=museum.
const DEMO = new URLSearchParams(window.location.search).get('demo');
const DEMO_MAP = new URLSearchParams(window.location.search).get('map') ?? 'house';
// Before every round there's a vote on the map. Not on a phone by itself, where the only one to ask picked it at the start.
const VOTES = !HERE && (!DEMO || DEMO === 'vote');
const DEMO_PHONE = DEMO === 'vote' && new URLSearchParams(window.location.search).has('phone'); // &demo=vote&phone: Eva's phone, instead of the TV

const baseSettings = { map: 'house', seekers: 'auto', rounds: 'all', hide: 120, seek: 180, whistle: 'normal', zaps: 2, reloadHit: config.laser.hit, reloadMiss: config.laser.miss, arrows: true, cams: true };

function publicView(g) {
  if (!g) return null;
  const { phase, round, rounds, rid, players, picked, ballot, roles, first, startAt, seekAt, endsAt, ready, found, hits, dares, votes, scores, gained, winners, hidersWon, loose, settings } = g;
  return { phase, round, rounds, rid, players, picked, ballot, roles, first, startAt, seekAt, endsAt, ready, found, hits, dares, votes, scores, gained, winners, hidersWon, loose, map: g.place, seekers: G.seekerCount(settings, players.length), arrows: settings.arrows, zaps: G.zapsToWin(g), reload: G.reloadTimes(g) };
}
// The place of the round that's on, with everything that's loose in it.
const placeNow = (g) => placeOf(g.place, g.loose, g.rid);

function startSpot(map, k) {
  return { x: map.spawn.x + (k % 5) * 0.75, y: 0, z: map.spawn.z + (k % 2 ? 0.45 : -0.45), yaw: map.spawn.yaw, pitch: 0, kind: 0, mv: 0 };
}
// Where a hider was, for the reveal.
const spotOf = ({ x, y, z, yaw, kind, fix }) => ({ x, y, z, yaw, pitch: 0, kind, mv: 0, fix });

function loadSaved() {
  if (DEMO) {
    const g = G.newGame(DEMO === 'vote' ? ['Ana', 'Ben', 'Cleo', 'Dan', 'Eva'].map((name) => ({ name })) : BOTS.slice(0, 5).map((name) => ({ name, bot: true })), { ...baseSettings, hide: 60, map: DEMO_MAP });
    return { game: g, live: [], spots: {} };
  }
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (s?.game?.v === 1 && s.game.players?.length) return { spots: {}, ...s };
  } catch {
    /* nothing saved */
  }
  return { game: null, live: [], spots: {} };
}

export default function PropHuntApp() {
  const [first] = useState(loadSaved);
  const [game, setGame] = useState(first.game);
  const gameRef = useRef(game);
  // Where everyone is and what they look like: changes many times a second, so it's not React state.
  const live = useRef(first.live);
  const trails = useRef([]); // the way each player with a phone just went, for the TV to draw
  const spots = useRef(first.spots); // each hider's place when they got out, or at the end
  const minds = useRef([]); // the computer players' thoughts
  const whistles = useRef({});
  const fx = useRef([]); // zaps for the TV to draw
  const dirty = useRef(true);
  const [camera, setCamera] = useState('auto'); // 'auto' | 'cams' | a seeker
  const [camAt, setCamAt] = useState(0); // which security camera or hiding spot
  const [muted, setMutedState] = useState(isMuted());
  const [showPhones, setShowPhones] = useState(false);
  const [howTo, setHowTo] = useState(false);
  const buzz = useBuzzHost();

  const commit = useCallback((next) => {
    if (next === gameRef.current) return;
    gameRef.current = next;
    setGame(next);
  }, []);
  const save = useCallback(() => {
    if (DEMO) return;
    try {
      if (gameRef.current) localStorage.setItem(SAVE_KEY, JSON.stringify({ game: gameRef.current, live: live.current.map(({ path, ...a }) => a), spots: spots.current }));
      else localStorage.removeItem(SAVE_KEY);
    } catch {
      /* storage unavailable */
    }
  }, []);
  useEffect(save, [game, save]);

  // ---- telling the phones
  const tell = useCallback((i, data) => sendLiveTo(i, { r: gameRef.current?.rid, ...data }), []);
  const people = (g) => g.players.map((p, i) => (p.bot ? -1 : i)).filter((i) => i >= 0);
  const tellAll = useCallback((data) => people(gameRef.current).forEach((j) => tell(j, data)), [tell]);

  const startRound = useCallback(
    (g) => {
      // both: on a phone, taking turns hiding and seeking.
      const turn = G.nextRound(g.settings.both ? { ...g, sought: g.sought.map((n, i) => (i ? n : g.round % 2 ? -1000 : 1000)) } : g);
      const id = VOTES ? g.place : placeFor(g.settings.map);
      const next = { ...turn, place: id, loose: packLoose(shuffle(id)) };
      live.current = next.players.map((_, i) => ({ ...startSpot(bareOf(id), i), fix: (live.current[i]?.fix ?? 0) + 1, at: Date.now(), changeAt: 0, loadAt: 0, safeUntil: 0, dareAt: 0 }));
      spots.current = {};
      whistles.current = {};
      minds.current = next.players.map(() => ({}));
      dirty.current = true;
      setCamera('auto');
      setCamAt(0);
      play('go');
      commit(next);
    },
    [commit]
  );

  // Right before a round: which map? Without a vote it starts at once.
  const beforeRound = useCallback(
    (g) => {
      if (!VOTES) startRound(g);
      else commit(G.startVote(g, someMaps(config.mapVote.maps, g.place), config.mapVote.seconds));
    },
    [commit, startRound]
  );
  const endVote = useCallback(() => {
    play('mapPicked');
    commit(G.closeVote(gameRef.current, config.mapVote.result));
  }, [commit]);

  const beginHunt = useCallback(() => {
    const g = gameRef.current;
    const now = Date.now();
    const next = G.startSeek(g, now);
    const place = placeNow(g);
    const hidden = live.current.filter((_, i) => g.roles[i] === 'h');
    const starts = Array.from({ length: 10 }, (_, k) => startSpot(place, k));
    live.current.forEach((a, i) => {
      a.changeAt = 0; // in the hunt there's another wait, and it starts with a change
      if (g.roles[i] === 's') {
        // Somebody may be hiding right where the seekers start.
        const spot = starts.find((o) => hidden.every((b) => Math.hypot(b.x - o.x, b.z - o.z) > 0.8)) ?? starts[0];
        starts.splice(starts.indexOf(spot), 1);
        Object.assign(a, spot, { fix: a.fix + 1, loadAt: 0, path: null });
      } else if (g.roles[i] === 'h') {
        // Computer players who didn't make it in time stay where they are.
        if (g.players[i].bot) Object.assign(a, { path: null, mv: 0 });
        if (a.kind) return;
        // Not anything yet? Then the nearest thing it is.
        const far = (t) => Math.hypot(t.x - a.x, t.z - a.z);
        const t = place.loose.reduce((best, o) => (!place.kinds[o.kind].stays && far(o) < far(best) ? o : best));
        Object.assign(a, settle(place, { ...a, turn: t.turn }, place.kinds[t.kind], { reach: 2 }), { kind: t.kind, yaw: t.turn, fix: a.fix + 1 });
      }
    });
    minds.current = g.players.map(() => ({}));
    whistles.current = Object.fromEntries(G.hidersLeft(g).map((i) => [i, now + G.whistleGap(next, now)]));
    dirty.current = true;
    play('huntStart');
    commit(next);
  }, [commit]);

  const closeRound = useCallback(() => {
    const g = gameRef.current;
    if (!['hide', 'seek'].includes(g.phase)) return;
    G.hidersLeft(g).forEach((i) => (spots.current[i] = spotOf(live.current[i])));
    const next = G.endRound(g);
    play(next.hidersWon ? 'hidersWin' : 'seekersWin', {});
    setCamAt(0);
    commit(next);
  }, [commit]);

  // One shot by a seeker. who: the hider it hit, or null. at: where it ended. mark: it leaves a burn there.
  const zap = useCallback(
    (by, who, at, mark) => {
      const g = gameRef.current;
      const a = live.current[by];
      const now = Date.now();
      // Half a second early is fine: a phone's clock starts when the button is pressed, not when we hear about it.
      if (!g || !['hide', 'seek'].includes(g.phase) || g.roles[by] !== 's' || now < a.loadAt - 500) return;
      const b = who != null && g.phase === 'seek' && g.roles[who] === 'h' ? live.current[who] : null;
      const there = b && Math.hypot(b.x - a.x, b.z - a.z) < config.laser.reach + 1.5;
      // After a zap there's a moment to get away, or two seekers could knock somebody out at once.
      const again = there && now < b.safeUntil;
      const next = there && !again ? G.zap(g, who, by, now) : null;
      const out = next?.roles[who] === 'x';
      a.load = G.reloadTimes(g)[there ? 'hit' : 'miss'];
      a.loadAt = now + a.load * 1000;
      dirty.current = true;
      const ev = { k: 'ev', e: 'zap', by, at, mark: Boolean(mark && !there), hit: there ? who : null, again, out, left: next ? G.zapsToWin(g) - next.hits[who] : 0 };
      fx.current.push(ev);
      play('zap');
      if (g.phase === 'seek') tellAll(ev);
      else people(g).forEach((j) => g.first[j] === 's' && tell(j, ev)); // practice
      if (!next) {
        if (!there) play('miss');
        return;
      }
      play(out ? 'found' : 'hit');
      if (out) spots.current[who] = spotOf(b);
      else {
        // Run! And they may change right away.
        Object.assign(b, { safeUntil: now + config.laser.shield * 1000, changeAt: 0 });
        if (g.players[who].bot) minds.current[who] = { flee: { x: a.x, z: a.z } };
      }
      commit(next);
      if (!G.hidersLeft(next).length) setTimeout(() => gameRef.current?.rid === next.rid && closeRound(), 1800);
    },
    [closeRound, commit, tell, tellAll]
  );

  const whistle = useCallback(
    (i) => {
      const g = gameRef.current;
      const a = live.current[i];
      const now = Date.now();
      whistles.current[i] = now + G.whistleGap(g, now);
      if (!HERE || g.roles[0] !== 's') play('whistle', { voice: i, volume: 0.35 });
      tellAll({ k: 'ev', e: 'whistle', i, x: a.x, y: a.y, z: a.z });
      dirty.current = true;
      // Computer seekers prick up their ears.
      g.roles.forEach((r, j) => r === 's' && g.players[j].bot && hearWhistle((minds.current[j] ??= {}), live.current[j], a, now));
    },
    [tellAll]
  );

  // Every button, key and remote press goes through here.
  const act = useCallback(
    (action, arg) => {
      const g = gameRef.current;
      if (!g) return;
      if (action === 'next') {
        if (G.justUp(g)) return;
        if (g.phase === 'intro') beforeRound(g);
        else if (g.phase === 'vote') {
          if (g.ballot.pick == null) endVote();
          else startRound(g);
        } else if (g.phase === 'hide') beginHunt();
        else if (g.phase === 'round') {
          const done = G.withBonus(g);
          if (g.round >= g.rounds) {
            playSound('fanfare', volumeOf('cheer')); // over the winner song (see "The music" below)
            commit(G.finish(done));
          } else beforeRound(done);
        } else if (g.phase === 'over') beforeRound({ ...G.newGame(g.players, g.settings), sought: g.sought, picked: g.picked, place: g.place });
      } else if (action === 'first') commit(G.pickFirst(g, arg));
      else if (action === 'camera') {
        if (arg === 'auto' || arg === 'cams' || (Number.isInteger(arg) && g.roles[arg] === 's')) setCamera(arg);
      } else if (action === 'cam') setCamAt((n) => n + (arg === -1 ? -1 : 1));
      else if (action === 'more' && ['hide', 'seek'].includes(g.phase)) commit({ ...g, endsAt: g.endsAt + 30000 });
      else if (action === 'endRound') closeRound();
    },
    [beforeRound, beginHunt, closeRound, commit, endVote, startRound]
  );

  // What the phones ask for
  useEffect(
    () =>
      onPlayer((i, action, arg, _name, late) => {
        const g = gameRef.current;
        if (!g || g.players[i]?.bot) return;
        const a = live.current[i];
        const now = Date.now();
        if (action === 'vote') {
          commit(G.vote(g, i, Number(arg)));
          return;
        }
        if (action === 'map') {
          const next = G.voteMap(g, i, arg);
          if (next !== g) play('voted');
          commit(next);
          return;
        }
        if (!['hide', 'seek'].includes(g.phase) || !a) return;
        if (action === 'ready') {
          if (g.phase === 'hide' && g.roles[i] === 'h') {
            if (arg) play('ready');
            commit({ ...g, ready: { ...g.ready, [i]: Boolean(arg) } });
          }
          return;
        }
        if (action === 'dare') {
          if (g.phase !== 'seek' || g.roles[i] !== 'h' || (g.dares[i] ?? 0) >= config.dare.most || now < a.dareAt) return;
          a.dareAt = now + config.dare.wait * 1000;
          commit({ ...g, dares: { ...g.dares, [i]: (g.dares[i] ?? 0) + 1 } });
          whistle(i);
          return;
        }
        if (arg?.r !== g.rid) return;
        if (action === 'at') {
          const to = unpack(arg.p);
          if (!to || g.roles[i] === 'x' || to.fix !== a.fix) return;
          const place = placeNow(g);
          const far = Math.hypot(to.x - a.x, to.z - a.z);
          const out = to.x < 0 || to.z < 0 || to.x > place.size[0] || to.z > place.size[1] || to.y < -0.1 || to.y > place.height;
          // Turned into something: only what's really standing there, and not too soon after the last time.
          const changed = to.kind !== a.kind;
          const allowed = !changed || (g.roles[i] === 'h' && now > a.changeAt - 500 && place.loose.some((t) => t.kind === to.kind && reaches(place, t, to, config.change.reach + 1.2)));
          dirty.current = true;
          // Too far for the time that went by (a glitch): back to where the TV has it.
          if (out || !allowed || far > (6 * (now - a.at)) / 1000 + 1.5) {
            a.fix += 1;
            return;
          }
          if (changed) a.changeAt = now + G.changeWait(g) * 1000;
          Object.assign(a, to, { at: now });
          (trails.current[i] ??= new Trail()).add(to, late);
        } else if (action === 'zap') {
          const at = Array.isArray(arg.at) && arg.at.length === 3 && arg.at.every(Number.isFinite) ? arg.at : [a.x, 1, a.z];
          zap(i, Number.isInteger(arg.hit) ? arg.hit : null, at, arg.mark);
        }
      }),
    [commit, whistle, zap]
  );

  // The heartbeat of a round: the clock, whistles, computer players, telling the phones.
  useEffect(() => {
    let lastTick = null;
    let hurried = null;
    let lastSent = 0;
    let lastSave = 0;
    let before = Date.now();
    const id = setInterval(() => {
      const g = gameRef.current;
      const now = Date.now();
      const dt = Math.min(0.5, (now - before) / 1000);
      before = now;
      if (g?.phase === 'vote') {
        const s = Math.ceil((g.endsAt - now) / 1000);
        if (g.ballot.pick != null) {
          if (s <= 0) startRound(g);
        } else if (s <= 0) endVote();
        else if (s !== lastTick && s <= 5) play('voteTick');
        lastTick = s;
        return;
      }
      if (!g || !['hide', 'seek'].includes(g.phase)) return;
      const place = placeNow(g);
      const all = live.current;

      const s = Math.ceil((g.endsAt - now) / 1000);
      if (s !== lastTick && s > 0) {
        if (g.phase === 'hide' && s <= 5) play('count');
        if (g.phase === 'seek' && s <= 10) play('tick');
        if (g.phase === 'seek' && s <= config.lastWhistles.seconds && hurried !== g.rid) {
          hurried = g.rid;
          play('hurry');
          Object.keys(whistles.current).forEach((i) => (whistles.current[i] = Math.min(whistles.current[i], now + G.whistleGap(g, now))));
        }
      }
      lastTick = s;
      if (now >= g.endsAt) {
        if (g.phase === 'hide') beginHunt();
        else closeRound();
        return;
      }
      if (g.phase === 'hide' && s > 4 && G.allReady(g)) commit({ ...g, endsAt: now + 4000 });

      all.forEach((a, i) => {
        if (!g.players[i].bot || g.roles[i] === 'x') return;
        const mind = (minds.current[i] ??= {});
        if (g.roles[i] === 'h') {
          const taken = () => all.map((b, j) => (j !== i && g.roles[j] === 'h' ? minds.current[j]?.plan?.spot ?? (b.kind ? { ...b, turn: b.yaw } : null) : null)).filter(Boolean);
          if (g.phase === 'hide') {
            if (g.ready[i]) return;
            mind.plan ??= plan(place, a, taken());
          } else if (mind.flee) {
            Object.assign(mind, { plan: plan(place, a, taken(), mind.flee), flee: null });
            a.path = null;
          } else if (!mind.plan) {
            // Now and then somewhere else, when there's nobody around to see it.
            mind.restless ??= now + 15000 + Math.random() * 60000;
            if (now < mind.restless) return;
            mind.restless = null;
            if (all.some((b, j) => g.roles[j] === 's' && Math.hypot(b.x - a.x, b.z - a.z) < 9)) return;
            mind.plan = plan(place, a, taken());
          }
          dirty.current = true;
          if (hiderStep(place, a, mind, now, dt, config.speed.hider, G.changeWait(g)) && g.phase === 'hide') commit({ ...gameRef.current, ready: { ...gameRef.current.ready, [i]: true } });
          return;
        }
        // A computer seeker
        dirty.current = true;
        const hiders = g.phase === 'seek' && now - g.seekAt > 1500 ? G.hidersLeft(g).map((j) => ({ i: j, a: all[j] })) : [];
        const shot = seekerStep(place, a, hiders, mind, now, dt, config.speed.seeker);
        if (shot && g.phase === 'seek') zap(i, shot.who, shot.at, shot.mark);
      });

      if (g.phase === 'seek') {
        G.hidersLeft(gameRef.current).forEach((i) => {
          if (now >= (whistles.current[i] ??= now + G.whistleGap(g, now))) whistle(i);
        });
      }

      if (gameRef.current?.rid !== g.rid || !['hide', 'seek'].includes(gameRef.current.phase)) return;
      if ((dirty.current && now - lastSent >= 85) || now - lastSent > 700) {
        dirty.current = false;
        lastSent = now;
        const cur = gameRef.current;
        const packed = all.map(pack);
        people(cur).forEach((j) =>
          tell(j, {
            k: 'at',
            p: packed.map((p, i) => (i === j || G.maySee(cur, j, i) ? p : 0)),
            ...(cur.roles[j] === 's' ? { l: Math.max(0, all[j].loadAt - now) } : {}),
            ...(cur.roles[j] === 'h' ? { c: Math.max(0, all[j].changeAt - now), w: cur.phase === 'seek' ? Math.max(0, whistles.current[j] - now) : null } : {}),
          })
        );
      }
      if (now - lastSave > 2500) {
        lastSave = now;
        save();
      }
    }, 50);
    return () => clearInterval(id);
  }, [beginHunt, closeRound, commit, endVote, save, startRound, tell, whistle, zap]);

  // Phones: every player is a "team" of one on the phones.
  useEffect(() => {
    if (!HERE && buzzersWanted()) startHost();
  }, []);
  const view = publicView(game);
  const teams = game ? game.players.map((p, i) => ({ name: p.name, score: game.scores[i] })) : [];
  useEffect(() => {
    syncGame(game?.phase ?? null, teams, 'prophunt', view);
    dirty.current = true;
  }, [game]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    // The remote doesn't draw the place, so it doesn't need to know what stands where.
    setHostInfo(game ? { kind: 'prophunt', phase: game.phase, view: { ...view, loose: null }, camera } : { kind: 'prophunt', phase: 'setup' });
  }, [game, camera]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => onRemote((action, arg) => act(action, arg)), [act]);

  const playing = game && ['hide', 'seek'].includes(game.phase);
  const voting = game?.phase === 'vote';
  useEffect(() => {
    const onKey = (e) => {
      if (e.target.closest?.('input, textarea, select') || e.metaKey || e.altKey || e.ctrlKey || HERE) return;
      const g = gameRef.current;
      if (!g || howTo || showPhones) return;
      const k = e.key.toLowerCase();
      const on = ['hide', 'seek'].includes(g.phase);
      if (k === 'enter' && !on) {
        if (document.activeElement?.tagName === 'BUTTON') document.activeElement.blur();
        if (!e.repeat) act('next');
      } else if (k === '?' || k === 'h') setHowTo(true);
      else if (k === 'arrowright') act('cam', 1);
      else if (k === 'arrowleft') act('cam', -1);
      else if (!on) return;
      else if (k === 'a') act('camera', 'auto');
      else if (k === 'c') act('camera', 'cams');
      else if (/^\d$/.test(k)) act('camera', (Number(k) + 9) % 10);
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [act, howTo, showPhones]);

  // The music. The sound that starts or ends a part of the round comes first: wait for it.
  const music = !game || game.phase === 'intro' ? 'intro' : { vote: 'vote', hide: 'hide', seek: 'hunt', round: 'reveal', over: 'winner' }[game.phase];
  const round = music === 'intro' ? '' : music === 'vote' ? `vote ${game.round}` : game.rid;
  const away = useAway();
  useEffect(
    () => (away ? undefined : loop(music, round, { wait: { hide: 600, hunt: 600, reveal: 1200 }[music], after: ['go', 'huntStart', 'hidersWin', 'seekersWin'], once: music === 'winner' })),
    [music, round, muted, away]
  );

  // Test screens: put everybody in place at once.
  useEffect(() => {
    if (!DEMO) return;
    if (gameRef.current?.phase === 'intro') act('next');
    if (DEMO === 'vote') [1, 0, 1, 2].forEach((k, i) => setTimeout(() => commit(G.voteMap(gameRef.current, i, k)), 1200 * (i + 1)));
    if (['vote', 'hide'].includes(DEMO) || gameRef.current.phase !== 'hide') return;
    const place = placeNow(gameRef.current);
    const taken = [];
    G.hidersLeft(gameRef.current).forEach((i) => {
      const { spot } = plan(place, live.current[i], taken);
      taken.push(spot);
      Object.assign(live.current[i], { x: spot.x, y: spot.y, z: spot.z, yaw: spot.turn, kind: spot.kind, path: null, mv: 0 });
    });
    beginHunt();
    if (DEMO === 'seek') return;
    const n = gameRef.current;
    const [a] = G.hidersLeft(n);
    spots.current[a] = spotOf(live.current[a]);
    commit(G.find({ ...n, seekAt: n.seekAt - 60000 }, a, n.roles.indexOf('s')));
    closeRound();
    if (DEMO === 'over') commit(G.finish(gameRef.current));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const leave = () => {
    if (!game || game.phase === 'over' || window.confirm('End this game and start over?')) commit(null);
  };
  const toggleMute = () => {
    setMuted(!muted);
    setMutedState(!muted);
  };
  const rules = game && howToSteps(game.settings);
  // Right on a phone that was the first question already.
  const firstSeekers = game && !HERE && <FirstSeekers view={view} onPick={(i) => act('first', i)} />;
  const start = (players, settings, sought) => {
    commit({ ...G.newGame(players, settings), ...(sought ? { sought } : {}) });
    // On a phone the rules only come up the first time.
    if (HERE && !firstTime('prophunt')) act('next');
  };

  if (DEMO_PHONE && voting) return <PropHuntPhone game={{ you: 4, extra: view }} send={(m) => commit(G.voteMap(gameRef.current, 4, m.arg))} />;
  return (
    <div className={`app ph-app ${playing || voting || game?.phase === 'round' ? 'full' : ''} ${HERE ? 'here' : ''}`}>
      {HERE && <HereBar title={config.title} playing={Boolean(game)} muted={muted} onMute={toggleMute} onRules={game && game.phase !== 'intro' ? () => setHowTo(true) : null} onNew={leave} />}
      {!HERE && <header className="topbar">
        <span className="topbar-title">{config.title}</span>
        <div className="row">
          <a className="btn small" href="/">
            🎮 Games
          </a>
          <button className="btn small" onClick={() => setShowPhones(true)}>
            📱 Phones{buzz.status === 'off' ? '' : ` (${buzz.phones.filter((p) => p.name).length})`}
          </button>
          <button className="btn small" onClick={toggleMute} aria-pressed={muted}>
            {muted ? '🔇 Sound off' : '🔊 Sound on'}
          </button>
          {game && game.phase !== 'intro' && (
            <button className="btn small" onClick={() => setHowTo(true)}>
              ❓ How to play
            </button>
          )}
          {game?.phase === 'hide' && (
            <button className="btn small" onClick={() => act('next')}>
              🔎 Start the hunt now
            </button>
          )}
          {playing && (
            <button className="btn small" onClick={() => window.confirm('End this round now?') && act('endRound')}>
              🏁 End round
            </button>
          )}
          {game && (
            <button className="btn small" onClick={leave}>
              New game
            </button>
          )}
        </div>
      </header>}

      {!game && HERE && <PropHuntPhoneStart onStart={start} />}
      {!game && !HERE && <Setup onStart={start} onPhones={() => setShowPhones(true)} />}
      {game?.phase === 'intro' && <HowToPlay className="ph-howto" title="How to play Prop Hunt" {...rules} startLabel="Start round 1" onStart={() => act('next')}>{firstSeekers}</HowToPlay>}
      {playing && HERE && <HerePhone screen={PropHuntPhone} onLeave={leave} />}
      {game && ((playing && !HERE) || voting || game.phase === 'round') && <Place game={game} view={view} live={live} trails={trails} spots={spots} fx={fx} camera={camera} camAt={camAt} act={act} />}
      {game?.phase === 'over' && <Over game={game} act={act}>{firstSeekers}</Over>}

      {howTo && rules && <HowToPlay className="ph-howto" title="How to play Prop Hunt" {...rules} overlay onClose={() => setHowTo(false)} />}
      {showPhones && (
        <PhonesPanel game="prophunt" teams={teams} onClose={() => setShowPhones(false)} />
      )}
    </div>
  );
}

// Playing right on a phone: you against the computer.
function PropHuntPhoneStart({ onStart }) {
  return (
    <PhoneStart
      game="prophunt"
      title="PROP HUNT"
      blurb="Turn into a chair, a cake or a traffic cone and hold still. Or grab the blaster and find out which chair isn’t one."
      defaults={{ role: 'h', bots: 4, map: 'house', hide: 90, zaps: 2, reloadHit: config.laser.hit, reloadMiss: config.laser.miss, rounds: 1 }}
      options={(c) => [
        { key: 'role', label: 'You', choices: [['h', '🪑 Hide'], ['s', '⚡ Seek'], ['both', '🔄 Take turns']] },
        { key: 'bots', label: 'Computer players', choices: [2, 4, 6].map((n) => [n, n]) },
        { key: 'map', label: 'Where', choices: Object.entries(MAPS).map(([k, m]) => [k, m.name]) },
        ...(c.role !== 's' ? [{ key: 'hide', label: 'Time to hide', choices: [[60, '1:00'], [90, '1:30'], [120, '2:00']] }] : []),
        { key: 'zaps', label: 'Zaps until you’re out', choices: config.zapOptions.map((n) => [n, n]) },
        { key: 'reloadHit', label: 'Seconds to reload after a hit', choices: [3, 5, 8].map((n) => [n, n]) },
        { key: 'reloadMiss', label: 'Seconds to reload after a miss', choices: [5, 8, 12].map((n) => [n, n]) },
        { key: 'rounds', label: 'Rounds', choices: (c.role === 'both' ? [2, 4] : [1, 3]).map((n) => [n, n]) },
      ]}
      onStart={(c) => {
        const players = [{ name: 'You' }, ...BOTS.slice(0, c.bots).map((name) => ({ name, bot: true }))];
        // Whoever has been a seeker the fewest times is next, so this decides when it's you.
        const mine = { h: 1000, s: -1000, both: 0.6 }[c.role];
        // When you seek, the computer doesn't need the whole time to hide.
        onStart(players, { ...baseSettings, map: c.map, seekers: 1, rounds: c.rounds, zaps: c.zaps, reloadHit: c.reloadHit, reloadMiss: c.reloadMiss, hide: c.role === 's' ? 60 : c.hide, both: c.role === 'both' }, players.map((_, i) => (i ? 0 : mine)));
      }}
    >
      <MusicCredit lines={config.musicCredit} />
    </PhoneStart>
  );
}

function howToSteps(s) {
  const [a, b] = (config.whistles[s.whistle] ?? config.whistles.normal).every;
  const zaps = Number(s.zaps);
  const { hit, miss } = G.reloadTimes({ settings: s });
  return {
    tagline: 'Hide and seek where the chairs might be somebody. Turn into a thing, hold still, and don’t get zapped!',
    steps: [
      { icon: '🪑', title: 'Hiders turn into things', text: `You get ${secs(s.hide * 1000)} to hide. Walk up to a chair, a plant or a traffic cone until it glows, and tap the button: now you look just like it.` },
      { icon: '🤫', title: 'Stand where it belongs', text: `Everything that’s loose in ${VOTES ? 'the place' : getMap(s.map).where} is somewhere else every round, so nobody knows what’s real. Move or change whenever you like, but not when somebody’s looking!` },
      { icon: '🎵', title: 'You can’t help whistling', text: `Every ${a} to ${b} seconds each hider whistles. ${HERE ? 'When you’re seeking, listen for which side it’s on.' : 'It comes out of the seekers’ phones: listen for which side it’s on.'}` },
      { icon: '⚡', title: 'Seekers zap', text: `Does something look odd? Aim and fire! The blaster has one shot. It takes ${hit} seconds to load ${hit === miss ? 'again' : `after a hit, and ${miss} after a miss`}.` },
      zaps === 1
        ? { icon: '💥', title: 'One zap and you’re out', text: 'Whoever gets zapped is out and watches the rest of the hunt.' }
        : { icon: '🏃', title: `${zaps} zaps and you’re out`, text: `Zapped? Run! You can turn into something else right away. After ${zaps} zaps you’re out, and you watch the rest of the hunt.` },
      { icon: '🏆', title: 'Points', text: `Hiders: 1 for every ${config.points.every} seconds, ${config.points.survived} more if you’re still in at the end. Seekers: ${config.points.find} for each hider they get out.${HERE ? '' : ` Best hiding spot, by vote: ${config.points.disguise}.`}` },
    ],
    tips: [
      ...(VOTES ? [`Before every round everybody votes for one of ${config.mapVote.maps} maps on their phone 🗳️ The most votes win.`] : []),
      'A teddy bear can jump up on a table. So can you, when you’re small.',
      'Feeling brave? 😗 whistles early for an extra point.',
      `In the last ${config.lastWhistles.seconds} seconds everybody whistles a lot more.`,
      ...(HERE ? [] : ['Only look at your own phone!']),
    ],
  };
}

// ---------------------------------------------------------------- the place on the TV

// The map that won the vote goes up behind its picture, so it's there when the round starts. A blink later: that keeps the
// TV busy for a moment, and the picture has to be up by then.
const upNext = (g) => g.ballot.pick != null && Date.now() - g.startAt > 700;

function Place({ game, view, live, trails, spots, fx, camera, camAt, act }) {
  const canvasRef = useRef(null);
  const [no3d, setNo3d] = useState(null); // or why there's no 3D
  const [showing, setShowing] = useState({ kind: 'cam', i: 0 });
  const [news, setNews] = useState(null); // somebody got zapped: { at, text }
  const now = useNow(200);
  const latest = useRef({});
  latest.current = { game, camera, camAt };
  const reveal = game.phase === 'round';

  useEffect(() => {
    const canvas = canvasRef.current;
    const { stage, why } = start3D(canvas, () => new Stage(canvas));
    if (!stage) {
      setNo3d(why);
      return undefined;
    }
    const unwatch = watch3D(stage, setNo3d);
    const drawn = [];
    const kicks = [];
    let rid = null;
    let raf = 0;
    let last = performance.now();
    let cut = 0;
    let turn = 0;
    let shot = { kind: 'cam', i: Math.floor(Math.random() * 9) };
    let shownAt = 0;
    let key = '';
    let looked = null;
    let woke = null; // the hider whose eyes just popped open, in the reveal
    const frame = (t) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.25, (t - last) / 1000);
      last = t;
      const { game: g, camera: want, camAt: n } = latest.current;
      if (g.phase === 'vote' && !upNext(g)) return;
      const bare = bareOf(g.place);
      stage.loadMap(bare);
      if (g.phase === 'vote') {
        rid = null;
        stage.tick(dt, []);
        stage.draw(lookFrom(bare.cams[0].at, bare.cams[0].to));
        return;
      }
      const place = placeNow(g);
      stage.setPlace(place);
      if (rid !== g.rid) {
        rid = g.rid;
        stage.setPlayers(g.players);
        drawn.length = kicks.length = 0;
      }
      const over = g.phase === 'round';
      live.current.forEach((a, i) => {
        const b = stage.buds[i];
        if (!b) return;
        const s = g.first[i] === 's';
        if (b.seeker !== s || !b.dressed) {
          b.dressed = true;
          b.setSeeker(s);
          b.fill(hexRgb(g.players[i].color));
        }
        // The TV never shows the hiders while they're still picking a spot.
        const there = over ? spots.current[i] : g.roles[i] === 's' || (g.roles[i] === 'h' && g.phase === 'seek') ? a : null;
        const way = there && !over && !g.players[i].bot ? trails.current[i]?.show(a.fix) : null;
        drawn[i] = way ? glide(drawn[i], way, dt, 30) : there ? glide(drawn[i], there, dt) : null;
        kicks[i] = (kicks[i] ?? 0) * Math.exp(-dt * 9);
      });
      fx.current.splice(0).forEach((e) => {
        const own = shot.kind === 'seeker' && shot.i === e.by;
        stage.beam(stage.muzzle(e.by, own), e.at, { hit: e.hit != null, mark: e.mark });
        kicks[e.by] = 1;
        if (e.hit == null || e.again) return;
        stage.startle(e.hit);
        setNews({ at: Date.now(), text: e.out ? `💥 ${g.players[e.hit].name} is out!` : `⚡ ${g.players[e.hit].name} got zapped!` });
        // See what happens next through the eyes of whoever did it.
        if (want === 'auto') {
          shot = { kind: 'seeker', i: e.by };
          cut = t + 5000;
        }
      });

      let view;
      let hand = null;
      let hide = [];
      let tags = [];
      if (over) {
        // One hiding place after another, slowly circling. Can you tell which one it is? Then the eyes pop open.
        const list = g.first.map((r, i) => (r === 'h' && spots.current[i] ? i : -1)).filter((i) => i >= 0);
        if (list.length) {
          const k = (((Math.floor((t - (shownAt ||= t)) / 6500) + n) % list.length) + list.length) % list.length;
          shot = { kind: 'spot', i: list[k] };
          const phase = ((t - shownAt) % 6500) / 6500;
          view = viewOf(place, spots.current[list[k]], phase);
          if (phase > 0.4) {
            tags = [list[k]];
            if (woke !== list[k]) stage.startle((woke = list[k]), 6);
          } else woke = null;
        } else view = lookFrom([place.size[0] / 2, 22, place.size[1] + 5], [place.size[0] / 2, 0, place.size[1] / 2], 50);
      } else {
        const seekers = g.roles.map((r, i) => (r === 's' ? i : -1)).filter((i) => i >= 0);
        const cams = place.cams.length;
        if (looked !== `${want}|${n}`) {
          looked = `${want}|${n}`;
          cut = 0;
        }
        if (g.phase === 'hide') {
          // A tour of the rooms, so nobody's spot is given away.
          if (t > cut) {
            shot = { kind: 'cam', i: (((turn++ + n) % cams) + cams) % cams };
            cut = t + 6000;
          }
        } else if (Number.isInteger(want) && g.roles[want] === 's') shot = { kind: 'seeker', i: want };
        else if (t > cut) {
          turn++;
          const useCam = want === 'cams' || (g.settings.cams && turn % 2 === 0) || !seekers.length;
          if (useCam) {
            // Often a room with a seeker in it; never picked by where the hiders are.
            const rooms = seekers.map((i) => roomAt(place, live.current[i].x, live.current[i].z)?.name);
            const near = place.cams.map((c, i) => (rooms.some((r) => r && c.name.startsWith(r)) ? i : -1)).filter((i) => i >= 0 && i !== shot.i);
            const from = Math.random() < 0.6 && near.length ? near : place.cams.map((_, i) => i).filter((i) => i !== shot.i);
            shot = { kind: 'cam', i: from[Math.floor(Math.random() * from.length)] };
            cut = t + 7000;
          } else {
            shot = { kind: 'seeker', i: seekers[Math.floor(turn / (want === 'auto' && g.settings.cams ? 2 : 1)) % seekers.length] };
            cut = t + 9000;
          }
        }
        if (shot.kind === 'seeker' && drawn[shot.i]) {
          const a = live.current[shot.i];
          view = eyes(drawn[shot.i]);
          hide = [shot.i];
          const left = (a.loadAt - Date.now()) / 1000;
          hand = { color: g.players[shot.i].color, full: left > 0 ? Math.max(0, 1 - left / a.load) : 1, kick: kicks[shot.i], bob: drawn[shot.i].moving ? Math.sin(t / 95) * 0.011 : 0 };
        } else {
          const c = place.cams[shot.kind === 'cam' ? shot.i % cams : 0];
          view = lookFrom(c.at, c.to);
          view.yaw += Math.sin(t / 2600) * 0.12;
        }
        tags = seekers;
      }
      const is = `${shot.kind}${shot.i}`;
      if (is !== key) {
        key = is;
        setShowing(shot);
      }
      stage.tick(dt, drawn);
      stage.draw({ ...view, hide, tags, hand, shift: over ? 0.17 : 0 });
    };
    raf = requestAnimationFrame(frame);
    window.__phTv = { stage, live, spots }; // for tests
    return () => {
      cancelAnimationFrame(raf);
      unwatch();
      stage.dispose();
    };
  }, [fx, live, spots, trails]);

  if (game.phase === 'vote') {
    return (
      <div className="ph-stage">
        <canvas ref={canvasRef} className="ph-canvas" />
        <VoteOnTV view={view} onNext={() => act('next')} />
      </div>
    );
  }
  const map = bareOf(game.place);
  const left = Math.max(0, game.endsAt - now);
  const hidden = G.hidersLeft(game);
  const hiders = game.first.map((r, i) => (r === 'h' ? i : -1)).filter((i) => i >= 0);
  const seekers = game.first.map((r, i) => (r === 's' ? i : -1)).filter((i) => i >= 0);
  const label = showing.kind === 'cam' ? `📹 ${map.cams[showing.i % map.cams.length].name} camera` : showing.kind === 'seeker' ? `🔎 ${game.players[showing.i]?.name}` : null;
  return (
    <div className="ph-stage">
      <canvas ref={canvasRef} className="ph-canvas" />
      {no3d != null && <div className="ph-broken">This browser isn’t drawing 3D right now, but the phones still work. {bringBack3D(no3d)}</div>}
      {!reveal && showing.kind === 'cam' && <div className="ph-cctv" />}
      {!reveal && showing.kind === 'seeker' && <i className="ph-cross" />}
      {!reveal && (
        <>
          <ul className="ph-side">
            {seekers.map((i) => (
              <li key={i} style={{ '--me': game.players[i].color }}>
                🔎 {game.players[i].name}
              </li>
            ))}
            {hiders.map((i) => (
              <li key={i} className={game.found[i] ? 'out' : ''} style={{ '--me': game.players[i].color }}>
                {game.found[i] ? '💥' : game.phase === 'hide' ? (game.ready[i] ? '✅' : '🏃') : '📦'} {game.players[i].name}
                {!game.found[i] && game.hits[i] > 0 && <em> {'⚡'.repeat(game.hits[i])}</em>}
              </li>
            ))}
          </ul>
          <div className={`ph-clock ${left < 15000 ? 'low' : ''}`}>
            <small>
              Round {game.round} of {game.rounds}
            </small>
            {secs(left)}
          </div>
          <div className="ph-label" key={label}>
            {label}
          </div>
          <div className="ph-banner">{news && Date.now() - news.at < 3000 ? news.text : game.phase === 'hide' ? `Pick a thing! ${hiders.filter((i) => game.ready[i]).length} of ${hiders.length} hidden` : `${hidden.length} still hidden`}</div>
          {game.phase === 'seek' && now - game.seekAt < 2500 && (
            <div className="ph-big">
              <b>The hunt is on!</b>
            </div>
          )}
        </>
      )}
      {reveal && <Reveal game={game} spots={spots} map={map} showing={showing} act={act} />}
    </div>
  );
}

function Reveal({ game, spots, map, showing, act }) {
  const { counts } = G.bestDisguise(game);
  const i = showing.kind === 'spot' ? showing.i : null;
  const spot = spots.current[i];
  const what = spot && map.kinds[spot.kind];
  const order = game.players.map((_, k) => k).sort((a, b) => game.scores[b] - game.scores[a]);
  const last = game.round >= game.rounds;
  return (
    <>
      {i != null && (
        <div className="ph-label reveal" key={i} style={{ '--me': game.players[i].color }}>
          {game.players[i].name}: {what ? aThing(what.name) : 'nothing yet'}
          <small>
            {spot ? roomAt(map, spot.x, spot.z)?.name : ''}, {game.found[i] ? `out after ${lasted(game.found[i].at)}, thanks to ${game.players[game.found[i].by].name}` : 'never found!'}
          </small>
        </div>
      )}
      <div className="ph-results">
        <h1>{game.hidersWon ? 'The hiders win! 🎉' : 'Everybody got zapped! ⚡'}</h1>
        <ol className="ph-table">
          {order.map((k) => (
            <li key={k} style={{ '--me': game.players[k].color }}>
              <span>
                {game.first[k] === 's' ? '🔎' : game.found[k] ? '💥' : '📦'} {game.players[k].name}
                {counts[k] > 0 && <em> {'👏'.repeat(Math.min(5, counts[k]))}</em>}
              </span>
              <span className="ph-plus">+{game.gained[k]}</span>
              <b>{game.scores[k]}</b>
            </li>
          ))}
        </ol>
        {!HERE && <p className="muted">Vote for the best hiding spot on your phone 👏 (+{config.points.disguise})</p>}
        <div className="row">
          <button className="btn" onClick={() => act('cam', 1)}>
            Next spot ▶
          </button>
          <button className="btn primary" onClick={() => act('next')}>
            {last ? 'Final results' : 'Next round'}
            {!HERE && ' (Enter)'}
          </button>
        </div>
      </div>
    </>
  );
}

function Over({ game, act, children }) {
  const order = game.players.map((_, i) => i).sort((a, b) => game.scores[b] - game.scores[a]);
  return (
    <div className="ph-over">
      <Celebration duration={12000} sound volume={volumeOf('fireworks')} />
      <h1>
        {winLine(game.winners.map((i) => game.players[i].name))} 🏆
      </h1>
      <ol className="ph-table">
        {order.map((i, k) => (
          <li key={i} style={{ '--me': game.players[i].color }}>
            <span>
              {medal(k)} {game.players[i].name}
            </span>
            <b>{game.scores[i]}</b>
          </li>
        ))}
      </ol>
      {children}
      <button className="btn primary ph-next" onClick={() => act('next')}>
        Play again{!HERE && ' (Enter)'}
      </button>
    </div>
  );
}

// ---------------------------------------------------------------- setup

function loadSettings() {
  try {
    return { ...baseSettings, ...JSON.parse(localStorage.getItem(SETTINGS_KEY)) };
  } catch {
    return baseSettings;
  }
}

function Setup({ onStart, onPhones }) {
  const [s, setS] = useState(loadSettings);
  const set = (patch) =>
    setS((old) => {
      const next = { ...old, ...patch };
      try {
        localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
      } catch {
        /* storage unavailable */
      }
      return next;
    });
  const [bots, setBots] = useState([]);
  const host = useBuzzHost();
  const phones = phoneNames(host).slice(0, G.MAX_PLAYERS);
  const computer = bots.slice(0, G.MAX_PLAYERS - phones.length);
  const total = phones.length + computer.length;
  const everybody = [...phones.map((name) => ({ name, piece: pieceOf(name) })), ...computer.map((name) => ({ name, bot: true }))];
  const colors = playerColors(everybody, G.COLORS);
  const options = {
    seekers: [['auto', `Automatic (${G.autoSeekers(Math.max(2, total))} for ${Math.max(2, total)} players)`], [1, '1'], [2, '2'], [3, '3']],
    rounds: [['all', 'Until everyone has been a seeker'], [1, '1'], [2, '2'], [3, '3'], [5, '5']],
    hide: config.hideOptions.map((n) => [n, secs(n * 1000) + (n < 60 ? ' seconds' : ' minutes')]),
    seek: config.seekOptions.map((n) => [n, `${n / 60} minutes`]),
    whistle: Object.entries(config.whistles).map(([k, w]) => [k, w.label]),
    zaps: config.zapOptions.map((n) => [n, n === 1 ? '1 zap' : `${n} zaps`]),
    reloadHit: config.reloadOptions.map((n) => [n, `${n} seconds`]),
    reloadMiss: config.reloadOptions.map((n) => [n, `${n} seconds`]),
  };
  const pick = (label, key) => (
    <label className="ph-option">
      <span>{label}</span>
      <select value={String(s[key])} onChange={(e) => set({ [key]: options[key].find(([v]) => String(v) === e.target.value)[0] })}>
        {options[key].map(([v, text]) => (
          <option key={v} value={String(v)}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
  const check = (label, key) => (
    <label className="ph-option check">
      <input type="checkbox" checked={s[key]} onChange={(e) => set({ [key]: e.target.checked })} />
      <span>{label}</span>
    </label>
  );
  const ok = phones.length >= 1 && total >= 2;
  const row = (n, i, onRemove) => (
    <div className="team-row" key={n}>
      <span className="phone-player" style={{ '--me': colors[i] }}>
        <i className="ph-dot" /> {n}
      </span>
      <button type="button" className="btn small" onClick={onRemove} aria-label={`Remove ${n}`}>
        ✕
      </button>
    </div>
  );
  return (
    <form
      className="setup ph-setup"
      onSubmit={(e) => {
        e.preventDefault();
        if (ok) onStart(everybody, s);
      }}
    >
      <h1 className="logo ph-logo">Prop Hunt</h1>
      <p className="ph-tagline">Be a chair. Hold still. Don't get zapped.</p>

      <h2>Who's playing?</h2>
      {host.status === 'off' ? (
        <button
          type="button"
          className="btn"
          onClick={() => {
            startHost();
            onPhones();
          }}
        >
          📱 Let players join from their phones
        </button>
      ) : (
        <p className="muted">
          📱 Players join by scanning the QR code{host.code && host.status === 'ready' && <> (game code {host.code})</>}.{' '}
          <button type="button" className="link-btn" onClick={onPhones}>
            Show QR code
          </button>
        </p>
      )}
      <RemovedPhones />
      {phones.map((n, i) => row(n, i, () => removePhone(n)))}
      {computer.map((n, i) => row(n, phones.length + i, () => setBots(bots.filter((b) => b !== n))))}
      {bots.length < BOTS.length && total < G.MAX_PLAYERS && (
        <button type="button" className="btn small" onClick={() => setBots([...bots, BOTS.find((b) => !bots.includes(b))])}>
          + Add a computer player
        </button>
      )}
      <p className="muted">🗳️ No need to pick a map: everybody votes for one before every round.</p>
      <div className="ph-options">
        {pick('Seekers', 'seekers')}
        {pick('Rounds', 'rounds')}
        {pick('Time to hide', 'hide')}
        {pick('Time to hunt', 'seek')}
        {pick('A hider is out after', 'zaps')}
        {pick('Laser reloads after a hit', 'reloadHit')}
        {pick('Laser reloads after a miss', 'reloadMiss')}
        {pick('Hiders whistle', 'whistle')}
        {check('Show seekers which way a whistle came from (easier)', 'arrows')}
        {check('Security cameras on the TV during the hunt', 'cams')}
      </div>
      <button type="submit" className="btn primary" disabled={!ok}>
        Next: how to play ▶
      </button>
      {!ok && <p className="muted">{phones.length ? 'You need at least two players. Add a computer player to try it alone.' : 'At least one phone needs to join, because everyone plays on their own phone.'}</p>}
      <MusicCredit lines={config.musicCredit} />
    </form>
  );
}
