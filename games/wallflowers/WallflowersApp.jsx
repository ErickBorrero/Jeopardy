// Wallflowers on the TV. The rules are in game.js and the 3D house in world.js; this file runs the
// rounds (where everyone is, whistles, sprays, the clock, the computer players) and draws the TV's screens.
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
import { hasClutter, placeOf } from './place.js';
import { follow, hidingSpot, route, seekerStep } from './bots.js';
import { middleOf } from './poses.js';
import { Stage, lookFrom, viewOf } from './world.js';
import { Trail, eyes, glide, hexRgb, lasted, pack, unpack } from './actor.js';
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
import WallflowersPhone from './Phone.jsx';
import './wallflowers.css';

const SAVE_KEY = saveKey('wallflowers-save-v1');
// Right on a phone, the phone's own screen makes some of the sounds: don't play those twice.
const play = (name, opt) => {
  if (!HERE || !['spray', 'hit', 'found'].includes(name)) playSoundHere(name, opt);
};
const SETTINGS_KEY = 'wallflowers-settings-v1';
const BOTS = ['🤖 Fern', '🤖 Moss', '🤖 Clover', '🤖 Basil', '🤖 Juniper', '🤖 Sage'];
const rand = (a, b) => a + Math.random() * (b - a);
const medal = (k) => ['🥇', '🥈', '🥉'][k] ?? `${k + 1}.`;

// Test screens: /?game=wallflowers&demo=vote | hide | seek | round | over (nobody has a phone, never saved). Add &map=museum,
// and &clutter=1 for all of its small things.
const DEMO = new URLSearchParams(window.location.search).get('demo');
const DEMO_MAP = new URLSearchParams(window.location.search).get('map') ?? 'house';
const DEMO_CLUTTER = new URLSearchParams(window.location.search).get('clutter') === '1';
// Before every round there's a vote on the map. Not on a phone by itself, where the only one to ask picked it at the start.
const VOTES = !HERE && (!DEMO || DEMO === 'vote');
const DEMO_PHONE = DEMO === 'vote' && new URLSearchParams(window.location.search).has('phone'); // &demo=vote&phone: Eva's phone, instead of the TV

const baseSettings = { map: 'house', seekers: 'auto', rounds: 'all', hide: 120, seek: 180, whistle: 'normal', sprays: 1, endless: false, clutter: false, arrows: true, cams: true };
// Where a round is played: the TV, the phones and the computer players all go by the same place.
const mapOf = (g) => placeOf(g.place, G.clutter(g));

function publicView(g) {
  if (!g) return null;
  const { phase, round, rounds, rid, players, picked, ballot, roles, first, startAt, seekAt, endsAt, ready, found, hits, dares, votes, scores, gained, winners, hidersWon, settings } = g;
  return { phase, round, rounds, rid, players, picked, ballot, roles, first, startAt, seekAt, endsAt, ready, found, hits, dares, votes, scores, gained, winners, hidersWon, map: g.place, clutter: G.clutter(g), seekers: G.seekerCount(settings, players.length), arrows: settings.arrows, sprays: G.spraysToWin(g), endless: G.endless(g) };
}

function startSpot(map, k) {
  return { x: map.spawn.x + (k % 5) * 0.75, y: 0, z: map.spawn.z + (k % 2 ? 0.45 : -0.45), yaw: map.spawn.yaw, pitch: 0, pose: 'stand', roll: 0, mv: 0 };
}

function loadSaved() {
  if (DEMO) {
    const g = G.newGame(DEMO === 'vote' ? ['Ana', 'Ben', 'Cleo', 'Dan', 'Eva'].map((name) => ({ name })) : BOTS.slice(0, 5).map((name) => ({ name, bot: true })), { ...baseSettings, hide: 60, map: DEMO_MAP, clutter: DEMO_CLUTTER });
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

export default function WallflowersApp() {
  const [first] = useState(loadSaved);
  const [game, setGame] = useState(first.game);
  const gameRef = useRef(game);
  // Where everyone is, with their paint: changes many times a second, so it's not React state.
  const live = useRef(first.live);
  const trails = useRef([]); // the way each player with a phone just went, for the TV to draw
  const spots = useRef(first.spots); // each hider's place when found, or at the end
  const minds = useRef([]); // the computer players' thoughts
  const whistles = useRef({});
  const fx = useRef([]); // splashes for the TV to draw
  const dirty = useRef(true);
  const stageRef = useRef(null);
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
  const tellSkin = useCallback(
    (i) => {
      const g = gameRef.current;
      const { skin } = live.current[i] ?? {};
      if (skin) people(g).forEach((j) => j !== i && G.maySee(g, j, i) && tell(j, { k: 'skin', i, s: skin }));
    },
    [tell]
  );
  const tellAll = useCallback((data) => people(gameRef.current).forEach((j) => tell(j, data)), [tell]);

  const startRound = useCallback(
    (g) => {
      // both: on a phone, taking turns hiding and seeking.
      const turn = G.nextRound(g.settings.both ? { ...g, sought: g.sought.map((n, i) => (i ? n : g.round % 2 ? -1000 : 1000)) } : g);
      const next = { ...turn, place: VOTES ? g.place : placeFor(g.settings.map) };
      const map = mapOf(next);
      live.current = next.players.map((_, i) => ({ ...startSpot(map, i), fix: (live.current[i]?.fix ?? 0) + 1, at: Date.now(), skin: null, tank: config.spray.tank, dareAt: 0 }));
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
    const map = mapOf(g);
    let k = 0;
    live.current.forEach((a, i) => {
      if (g.roles[i] === 's') Object.assign(a, startSpot(map, k++), { fix: a.fix + 1, tank: config.spray.tank, path: null });
      // Computer players that didn't make it to their spot in time stop where they are.
      else if (g.players[i].bot && a.path?.length) Object.assign(a, { path: null, mv: 0, pose: 'tuck' });
    });
    minds.current = g.players.map(() => ({}));
    whistles.current = Object.fromEntries(G.hidersLeft(g).map((i) => [i, now + G.whistleGap(next, now)]));
    dirty.current = true;
    play('go');
    commit(next);
  }, [commit]);

  const closeRound = useCallback(() => {
    const g = gameRef.current;
    if (!['hide', 'seek'].includes(g.phase)) return;
    G.hidersLeft(g).forEach((i) => {
      const { path, ...a } = live.current[i];
      spots.current[i] = { ...a, mv: 0 };
    });
    const next = G.endRound(g);
    play(next.hidersWon ? 'hidersWin' : 'seekersWin', {});
    setCamAt(0);
    commit(next);
  }, [commit]);

  const spray = useCallback(
    (by, i, at) => {
      const g = gameRef.current;
      const a = live.current[by];
      const now = Date.now();
      if (!g || !['hide', 'seek'].includes(g.phase) || g.roles[by] !== 's' || a.tank < 1) return;
      if (!G.endless(g)) a.tank -= 1;
      dirty.current = true;
      const b = g.phase === 'seek' && g.roles[i] === 'h' ? live.current[i] : null;
      const there = b && Math.hypot(b.x - a.x, b.z - a.z) < config.spray.reach + 1.2;
      // Sprayed, but not out: there's a moment to get away, or a full bottle would do it all in a second.
      const again = Boolean(there && now < b.safeUntil);
      const next = there && !again ? G.spray(g, i, by, now) : null;
      const out = next?.roles[i] === 'x';
      const [x, y, z] = there ? [b.x, b.y + middleOf(b), b.z] : at;
      const ev = { k: 'ev', e: 'splash', x, y, z, by, hit: there ? i : null, again, out, left: next ? G.spraysToWin(g) - next.hits[i] : 0 };
      fx.current.push(ev);
      play('spray');
      if (g.phase === 'seek') tellAll(ev);
      else people(g).forEach((j) => g.first[j] === 's' && tell(j, ev));
      if (!next) return;
      play(out ? 'found' : 'hit');
      if (out) {
        const { path, ...spot } = b;
        spots.current[i] = { ...spot, mv: 0 };
      } else {
        b.safeUntil = now + config.spray.shield * 1000;
        // A computer player runs, and hides somewhere else.
        if (g.players[i].bot) {
          Object.assign(b, { y: 0, pose: 'stand', roll: 0, path: null });
          minds.current[i] = { runs: true };
        }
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
      g.roles.forEach((r, j) => {
        if (r !== 's' || !g.players[j].bot || Math.random() > 0.55) return;
        minds.current[j].go = [a.x + rand(-1.5, 1.5), a.z + rand(-1.5, 1.5)];
      });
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
          const map = mapOf(g);
          const far = Math.hypot(to.x - a.x, to.z - a.z);
          const out = to.x < 0 || to.z < 0 || to.x > map.size[0] || to.z > map.size[1] || to.y < -0.1 || to.y > map.height;
          dirty.current = true;
          // Too far for the time that went by (a glitch): back to where the TV has it.
          if (out || far > (6 * (now - a.at)) / 1000 + 1.5) {
            a.fix += 1;
            return;
          }
          Object.assign(a, to, { at: now });
          (trails.current[i] ??= new Trail()).add(to, late);
        } else if (action === 'skin') {
          if (typeof arg.s !== 'string' || arg.s.length > 200000 || g.roles[i] !== 'h') return;
          a.skin = arg.s;
          tellSkin(i);
        } else if (action === 'sync') {
          // Its own paint too: the phone may have been refreshed.
          live.current.forEach((b, j) => b.skin && (j === i || G.maySee(g, i, j)) && tell(i, { k: 'skin', i: j, s: b.skin }));
          dirty.current = true;
        } else if (action === 'spray') {
          const at = Array.isArray(arg.at) && arg.at.length === 3 && arg.at.every(Number.isFinite) ? arg.at : [a.x, 1, a.z];
          spray(i, Number.isInteger(arg.hit) ? arg.hit : -1, at);
        }
      }),
    [commit, spray, tell, tellSkin, whistle]
  );

  // The heartbeat of a round: the clock, whistles, water tanks, computer players, telling the phones.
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
      const map = mapOf(g);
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
        if (g.roles[i] === 's') {
          const had = Math.floor(a.tank);
          a.tank = Math.min(config.spray.tank, a.tank + dt / config.spray.refill);
          if (Math.floor(a.tank) > had) dirty.current = true; // the phone can't spray until it hears about it
        }
        if (!g.players[i].bot || g.roles[i] === 'x') return;
        const mind = (minds.current[i] ??= {});
        if (g.roles[i] === 'h') {
          // Sprayed, but not out: it's on the run, also when the TV was refreshed in the meantime.
          mind.runs ??= g.phase === 'seek' && a.pose === 'stand' && g.hits?.[i] > 0;
          if (g.phase === 'hide' ? g.ready[i] : !mind.runs) return;
          if (!mind.spot) {
            // On the run it's as far as possible from everybody, the seekers too.
            const taken = g.phase === 'hide' ? minds.current.filter((m, j) => j !== i && m?.spot).map((m) => m.spot) : all.filter((b, j) => j !== i && g.roles[j] !== 'x');
            mind.spot = hidingSpot(map, taken);
            a.path = route(map, a.x, a.z, ...mind.spot.from);
          }
          dirty.current = true;
          if (!follow(a, config.speed.hider, dt)) return;
          const { x, y, z, yaw, pose, roll } = mind.spot;
          Object.assign(a, { x, y, z, yaw, pose, roll, mv: 0, path: null });
          // Painting takes a moment, like for everybody else.
          mind.paintAt ??= now + rand(2500, 9000);
          if (now < mind.paintAt) return;
          const st = stageRef.current;
          if (st?.buds[i]) {
            // Graphics that crashed usually come back in a second or two.
            if (!st.blend(i, a) && now < mind.paintAt + 8000) return;
            a.skin = st.buds[i].save();
            tellSkin(i);
          }
          if (g.phase === 'hide') commit({ ...gameRef.current, ready: { ...gameRef.current.ready, [i]: true } });
          else mind.runs = false;
          return;
        }
        // A computer seeker
        dirty.current = true;
        const hiders = g.phase === 'seek' && now - g.seekAt > 1500 ? G.hidersLeft(g).map((j) => ({ i: j, a: all[j], painted: Boolean(all[j].skin) })) : [];
        const got = seekerStep(map, a, hiders, mind, now, dt, config.speed.seeker);
        if (got >= 0) spray(i, got, [all[got].x, all[got].y + middleOf(all[got]), all[got].z]);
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
            w: cur.phase === 'seek' && cur.roles[j] === 'h' ? Math.max(0, whistles.current[j] - now) : null,
            ...(cur.roles[j] === 's' ? { t: Math.floor(all[j].tank) } : {}),
          })
        );
      }
      if (now - lastSave > 2500) {
        lastSave = now;
        save();
      }
    }, 50);
    return () => clearInterval(id);
  }, [beginHunt, closeRound, commit, endVote, save, spray, startRound, tell, tellSkin, whistle]);

  // Phones: every player is a "team" of one on the phones.
  useEffect(() => {
    if (!HERE && buzzersWanted()) startHost();
  }, []);
  const view = publicView(game);
  const teams = game ? game.players.map((p, i) => ({ name: p.name, score: game.scores[i] })) : [];
  useEffect(() => {
    syncGame(game?.phase ?? null, teams, 'wallflowers', view);
    dirty.current = true;
  }, [game]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    setHostInfo(game ? { kind: 'wallflowers', phase: game.phase, view, camera } : { kind: 'wallflowers', phase: 'setup' });
  }, [game, camera]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => onRemote((action, arg) => act(action, arg)), [act]);

  const playing = game && ['hide', 'seek'].includes(game.phase);
  const voting = game?.phase === 'vote';
  useEffect(() => {
    const onKey = (e) => {
      if (e.target.closest?.('input, textarea, select') || e.metaKey || e.altKey || e.ctrlKey) return;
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
  useEffect(() => (away ? undefined : loop(music, round, { wait: { hide: 600, hunt: 600, reveal: 1200 }[music], once: music === 'winner' })), [music, round, muted, away]);

  // Test screens: put everybody in place at once.
  useEffect(() => {
    if (!DEMO) return undefined;
    if (gameRef.current?.phase === 'intro') act('next');
    if (DEMO === 'vote') {
      const timers = [1, 0, 1, 2].map((k, i) => setTimeout(() => commit(G.voteMap(gameRef.current, i, k)), 1200 * (i + 1)));
      return () => timers.forEach(clearTimeout);
    }
    if (DEMO === 'hide' || gameRef.current.phase !== 'hide') return undefined;
    const t = setInterval(() => {
      const st = stageRef.current;
      const g = gameRef.current;
      if (!st?.buds.length) return;
      clearInterval(t);
      const map = mapOf(g);
      const taken = [];
      G.hidersLeft(g).forEach((i) => {
        const spot = hidingSpot(map, taken);
        taken.push(spot);
        Object.assign(live.current[i], spot, { path: null, mv: 0 });
        st.blend(i, live.current[i]);
        live.current[i].skin = st.buds[i].save();
      });
      beginHunt();
      if (DEMO === 'seek') return;
      const n = gameRef.current;
      const [a] = G.hidersLeft(n);
      spots.current[a] = { ...live.current[a] };
      commit(G.find({ ...n, seekAt: n.seekAt - 60000 }, a, n.roles.indexOf('s')));
      closeRound();
      if (DEMO === 'over') commit(G.finish(gameRef.current));
    }, 100);
    return () => clearInterval(t);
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
    if (HERE && !firstTime('wallflowers')) act('next');
  };

  if (DEMO_PHONE && voting) return <WallflowersPhone game={{ you: 4, extra: view }} send={(m) => commit(G.voteMap(gameRef.current, 4, m.arg))} />;
  return (
    <div className={`app wf-app ${playing || voting || game?.phase === 'round' ? 'full' : ''} ${HERE ? 'here' : ''}`}>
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

      {!game && HERE && <WallflowersPhoneStart onStart={start} />}
      {!game && !HERE && <Setup onStart={start} onPhones={() => setShowPhones(true)} />}
      {game?.phase === 'intro' && <HowToPlay className="wf-howto" title="How to play Wallflowers" {...rules} startLabel="Start round 1" onStart={() => act('next')}>{firstSeekers}</HowToPlay>}
      {playing && HERE && <HerePhone screen={WallflowersPhone} stageRef={stageRef} onLeave={leave} />}
      {game && ((playing && !HERE) || voting || game.phase === 'round') && <House game={game} view={view} live={live} trails={trails} spots={spots} fx={fx} stageRef={stageRef} camera={camera} camAt={camAt} act={act} />}
      {game?.phase === 'over' && <Over game={game} act={act}>{firstSeekers}</Over>}

      {howTo && rules && <HowToPlay className="wf-howto" title="How to play Wallflowers" {...rules} overlay onClose={() => setHowTo(false)} />}
      {showPhones && (
        <PhonesPanel game="wallflowers" teams={teams} onClose={() => setShowPhones(false)} />
      )}
    </div>
  );
}

// Playing right on a phone: you against the computer.
function WallflowersPhoneStart({ onStart }) {
  return (
    <PhoneStart
      game="wallflowers"
      title="WALLFLOWERS"
      blurb="Hide and seek with paint. Color yourself like the wallpaper, or go looking for the ones who did."
      defaults={{ role: 'h', bots: 4, map: 'house', clutter: 'no', hide: 90, sprays: 1, endless: 'no', rounds: 1, helper: 'no' }}
      options={(c) => [
        { key: 'role', label: 'You', choices: [['h', '🌱 Hide'], ['s', '🔎 Seek'], ['both', '🔄 Take turns']] },
        { key: 'bots', label: 'Computer players', choices: [2, 4, 6].map((n) => [n, n]) },
        ...(Object.keys(MAPS).length > 1 ? [{ key: 'map', label: 'Where', choices: Object.entries(MAPS).map(([k, m]) => [k, m.name]) }] : []),
        ...(hasClutter(c.map) ? [{ key: 'clutter', label: 'Small things lying around', choices: [['no', 'Put away'], ['yes', 'Cones, chairs, boxes and all']] }] : []),
        ...(c.role !== 's' ? [{ key: 'hide', label: 'Time to hide and paint', choices: [[60, '1:00'], [90, '1:30'], [180, '3:00']] }, { key: 'helper', label: 'Paint helper', choices: [['no', 'Off'], ['yes', '✨ A button that paints me']] }] : []),
        { key: 'sprays', label: 'Sprays until a hider is out', choices: [1, 2, 3, 5, 10].map((n) => [n, n]) },
        ...(c.role !== 'h' ? [{ key: 'endless', label: 'Your spray bottle', choices: [['no', `${config.spray.tank} sprays, then it refills`], ['yes', '∞ Unlimited sprays']] }] : []),
        { key: 'rounds', label: 'Rounds', choices: (c.role === 'both' ? [2, 4] : [1, 3]).map((n) => [n, n]) },
      ]}
      onStart={(c) => {
        const players = [{ name: 'You', helper: c.helper === 'yes' }, ...BOTS.slice(0, c.bots).map((name) => ({ name, bot: true }))];
        // Whoever has been a seeker the fewest times is next, so this decides when it's you.
        const mine = { h: 1000, s: -1000, both: 0.6 }[c.role];
        // When you seek, the computer doesn't need the whole time to hide.
        onStart(players, { ...baseSettings, map: c.map, clutter: c.clutter === 'yes', seekers: 1, rounds: c.rounds, sprays: c.sprays, endless: c.role !== 'h' && c.endless === 'yes', hide: c.role === 's' ? 60 : c.hide, both: c.role === 'both' }, players.map((_, i) => (i ? 0 : mine)));
      }}
    >
      <MusicCredit lines={config.musicCredit} />
    </PhoneStart>
  );
}

function howToSteps(s) {
  const [a, b] = (config.whistles[s.whistle] ?? config.whistles.normal).every;
  const sprays = G.spraysToWin({ settings: s });
  return {
    tagline: 'Hide and seek with paint. Blend in, hold still, and hope nobody looks twice!',
    steps: [
      { icon: '🌱', title: 'Hiders start out blank', text: `Everyone has ${secs(s.hide * 1000)} to run around ${VOTES ? 'the place' : getMap(s.map).where} and pick a spot. Hop up on things, too!` },
      { icon: '🎨', title: 'Paint yourself', text: 'Tap 🎨, touch a color in the room to pick it up, then rub it on your body. Match the wallpaper, the books, the rug…' },
      { icon: '🤸', title: 'Strike a pose', text: 'Flatten yourself on a wall, sit in a corner, lie down like on the beach. Your eyes disappear, so hold still.' },
      { icon: '🎵', title: 'You can’t help whistling', text: `Every ${a} to ${b} seconds each hider whistles. ${HERE ? 'When you’re seeking, listen for which side it’s on.' : 'It comes out of the seekers’ phones: listen for which side it’s on.'}` },
      { icon: '💦', title: 'Seekers spray', text: `Look around, point and spray. You jump twice as high as hiders, so look on top of things too. ${G.endless({ settings: s }) ? 'The bottle never runs out!' : `The bottle holds ${config.spray.tank} and refills slowly, so don’t spray everything!`}${sprays === 1 ? ' Whoever gets sprayed is out and watches.' : ''}` },
      ...(sprays === 1 ? [] : [{ icon: '🏃', title: `${sprays} sprays and you’re out`, text: `Sprayed? Run! Nobody can spray you again for ${config.spray.shield} seconds. Hide somewhere else, and paint yourself again. After ${sprays} sprays you’re out and watch.` }]),
      { icon: '🏆', title: 'Points', text: `Hiders: 1 for every ${config.points.every} seconds, ${config.points.survived} more if nobody finds you. Seekers: ${config.points.find} for each hider.${HERE ? '' : ` Best disguise, by vote: ${config.points.disguise}.`}` },
    ],
    tips: [
      ...(VOTES ? [`Before every round everybody votes for one of ${config.mapVote.maps} maps on their phone 🗳️ The most votes win.`] : []),
      'Feeling brave? 😗 whistles early for an extra point.',
      `In the last ${config.lastWhistles.seconds} seconds everybody whistles a lot more.`,
      ...(HERE ? [] : [s.cams ? 'The TV cuts between the seekers’ views and security cameras. Sharp eyes on the couch may spot somebody!' : 'The TV shows the hunt through the seekers’ eyes.',
      'Only look at your own phone!']),
    ],
  };
}

// ---------------------------------------------------------------- the house on the TV

// The map that won the vote goes up behind its picture, so it's there when the round starts. A blink later: that keeps the
// TV busy for a moment, and the picture has to be up by then.
const upNext = (g) => g.ballot.pick != null && Date.now() - g.startAt > 700;

function House({ game, view, live, trails, spots, fx, stageRef, camera, camAt, act }) {
  const canvasRef = useRef(null);
  const [no3d, setNo3d] = useState(null); // or why there's no 3D
  const [showing, setShowing] = useState({ kind: 'cam', i: 0 });
  const [news, setNews] = useState(null); // somebody got sprayed: { at, text }. Only when it takes more than one.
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
    stageRef.current = stage;
    const drawn = [];
    const skins = [];
    let rid = null;
    let raf = 0;
    let last = performance.now();
    let cut = 0;
    let turn = 0;
    let shot = { kind: 'cam', i: Math.floor(Math.random() * 9) };
    let shownAt = 0;
    let key = '';
    let looked = null;
    const frame = (t) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.25, (t - last) / 1000);
      last = t;
      const { game: g, camera: want, camAt: n } = latest.current;
      if (g.phase === 'vote' && !upNext(g)) return;
      const map = mapOf(g);
      stage.loadMap(map);
      if (g.phase === 'vote') {
        rid = null;
        stage.tick(dt, []);
        stage.draw(lookFrom(map.cams[0].at, map.cams[0].to));
        return;
      }
      if (rid !== g.rid) {
        rid = g.rid;
        stage.setPlayers(g.players);
        drawn.length = skins.length = 0;
      }
      const over = g.phase === 'round';
      live.current.forEach((a, i) => {
        const b = stage.buds[i];
        if (!b) return;
        const s = g.first[i] === 's';
        if (b.seeker !== s) {
          b.setSeeker(s);
          b.fill(hexRgb(g.players[i].color));
        }
        const skin = over ? spots.current[i]?.skin : a.skin;
        if (skin && skins[i] !== skin) {
          skins[i] = skin;
          b.load(skin);
        }
        // The TV never shows the hiders while they're still picking a spot.
        const there = over ? spots.current[i] : g.roles[i] === 's' || (g.roles[i] === 'h' && g.phase === 'seek') ? a : null;
        const way = there && !over && !g.players[i].bot ? trails.current[i]?.show(a.fix) : null;
        drawn[i] = way ? glide(drawn[i], way, dt, 30) : there ? glide(drawn[i], there, dt) : null;
      });
      fx.current.splice(0).forEach((e) => {
        stage.splash(e.x, e.y, e.z, e.out ? '#ffd23f' : '#7fd3ff', e.hit != null ? 60 : 24);
        if (e.hit == null || e.again || G.spraysToWin(g) === 1) return;
        setNews({ at: Date.now(), text: `💦 ${g.players[e.hit].name} ${e.out ? 'is out!' : `got sprayed! ${e.left} more to go`}` });
        // See them run, through the eyes of whoever did it.
        if (!e.out && want === 'auto') {
          shot = { kind: 'seeker', i: e.by };
          cut = t + 5000;
        }
      });

      let view;
      let hide = [];
      let tags = [];
      if (over) {
        // One hiding place after another, slowly circling
        const list = g.first.map((r, i) => (r === 'h' && spots.current[i] ? i : -1)).filter((i) => i >= 0);
        if (list.length) {
          const k = (((Math.floor((t - (shownAt ||= t)) / 5500) + n) % list.length) + list.length) % list.length;
          shot = { kind: 'spot', i: list[k] };
          const phase = ((t - shownAt) % 5500) / 5500;
          const at = spots.current[list[k]];
          // Far away first (can you spot them?), then closer.
          view = viewOf(map, at, phase);
          if (phase > 0.35) tags = [list[k]];
        } else view = lookFrom([map.size[0] / 2, 22, map.size[1] + 5], [map.size[0] / 2, 0, map.size[1] / 2], 50);
      } else {
        const seekers = g.roles.map((r, i) => (r === 's' ? i : -1)).filter((i) => i >= 0);
        const cams = map.cams.length;
        if (looked !== `${want}|${n}`) {
          looked = `${want}|${n}`;
          cut = 0;
        }
        if (g.phase === 'hide') {
          // A tour of the empty rooms, so nobody's spot is given away.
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
            const rooms = seekers.map((i) => roomAt(map, live.current[i].x, live.current[i].z)?.name);
            const near = map.cams.map((c, i) => (rooms.some((r) => r && c.name.startsWith(r)) ? i : -1)).filter((i) => i >= 0 && i !== shot.i);
            const from = Math.random() < 0.6 && near.length ? near : map.cams.map((_, i) => i).filter((i) => i !== shot.i);
            shot = { kind: 'cam', i: from[Math.floor(Math.random() * from.length)] };
            cut = t + 7000;
          } else {
            shot = { kind: 'seeker', i: seekers[Math.floor(turn / (want === 'auto' && g.settings.cams ? 2 : 1)) % seekers.length] };
            cut = t + 9000;
          }
        }
        if (shot.kind === 'seeker' && drawn[shot.i]) {
          view = eyes(drawn[shot.i], map);
          hide = [shot.i];
        } else {
          const c = map.cams[shot.kind === 'cam' ? shot.i % cams : 0];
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
      stage.draw({ ...view, hide, tags, shift: over ? 0.17 : 0 });
    };
    raf = requestAnimationFrame(frame);
    window.__wfTv = { stage, live, spots }; // for tests
    return () => {
      cancelAnimationFrame(raf);
      unwatch();
      stageRef.current = null;
      stage.dispose();
    };
  }, [fx, live, spots, stageRef, trails]);

  if (game.phase === 'vote') {
    return (
      <div className="wf-stage">
        <canvas ref={canvasRef} className="wf-canvas" />
        <VoteOnTV view={view} isTidy={(id) => !view.clutter && hasClutter(id)} onNext={() => act('next')} />
      </div>
    );
  }
  const map = mapOf(game);
  const left = Math.max(0, game.endsAt - now);
  const hidden = G.hidersLeft(game);
  const hiders = game.first.map((r, i) => (r === 'h' ? i : -1)).filter((i) => i >= 0);
  const seekers = game.first.map((r, i) => (r === 's' ? i : -1)).filter((i) => i >= 0);
  const label = showing.kind === 'cam' ? `📹 ${map.cams[showing.i % map.cams.length].name} camera` : showing.kind === 'seeker' ? `🔎 ${game.players[showing.i]?.name}` : null;
  return (
    <div className="wf-stage">
      <canvas ref={canvasRef} className="wf-canvas" />
      {no3d != null && <div className="wf-broken">This browser isn’t drawing 3D right now, but the phones still work. {bringBack3D(no3d)}</div>}
      {!reveal && showing.kind === 'cam' && <div className="wf-cctv" />}
      {!reveal && (
        <>
          <ul className="wf-side">
            {seekers.map((i) => (
              <li key={i} style={{ '--me': game.players[i].color }}>
                🔎 {game.players[i].name}
              </li>
            ))}
            {hiders.map((i) => (
              <li key={i} className={game.found[i] ? 'out' : ''} style={{ '--me': game.players[i].color }}>
                {game.found[i] ? '💦' : game.phase === 'hide' ? (game.ready[i] ? '✅' : '🎨') : '🌱'} {game.players[i].name}
                {!game.found[i] && game.hits?.[i] > 0 && <em>{` 💧${game.hits[i]}/${G.spraysToWin(game)}`}</em>}
              </li>
            ))}
          </ul>
          <div className={`wf-clock ${left < 15000 ? 'low' : ''}`}>
            <small>
              Round {game.round} of {game.rounds}
            </small>
            {secs(left)}
          </div>
          <div className="wf-label" key={label}>
            {label}
          </div>
          <div className="wf-banner">{news && Date.now() - news.at < 3000 ? news.text : game.phase === 'hide' ? `Hiders are painting! ${hiders.filter((i) => game.ready[i]).length} of ${hiders.length} hidden` : `${hidden.length} still hidden`}</div>
          {game.phase === 'seek' && now - game.seekAt < 2500 && (
            <div className="wf-big">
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
  const place = i != null && spots.current[i] ? roomAt(map, spots.current[i].x, spots.current[i].z)?.name : '';
  const order = game.players.map((_, k) => k).sort((a, b) => game.scores[b] - game.scores[a]);
  const last = game.round >= game.rounds;
  return (
    <>
      {i != null && (
        <div className="wf-label reveal" key={i} style={{ '--me': game.players[i].color }}>
          {game.players[i].name}: {place}
          <small>{game.found[i] ? `found by ${game.players[game.found[i].by].name} after ${lasted(game.found[i].at)}` : 'never found!'}</small>
        </div>
      )}
      <div className="wf-results">
        <h1>{game.hidersWon ? 'The hiders win! 🌿' : 'Everyone was found! 💦'}</h1>
        <ol className="wf-table">
          {order.map((k) => (
            <li key={k} style={{ '--me': game.players[k].color }}>
              <span>
                {game.first[k] === 's' ? '🔎' : game.found[k] ? '💦' : '🌿'} {game.players[k].name}
                {counts[k] > 0 && <em> {'🎨'.repeat(Math.min(5, counts[k]))}</em>}
              </span>
              <span className="wf-plus">+{game.gained[k]}</span>
              <b>{game.scores[k]}</b>
            </li>
          ))}
        </ol>
        {!HERE && <p className="muted">Vote for the best disguise on your phone 🎨 (+{config.points.disguise})</p>}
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
    <div className="wf-over">
      <Celebration duration={12000} sound volume={volumeOf('fireworks')} />
      <h1>
        {winLine(game.winners.map((i) => game.players[i].name))} 🏆
      </h1>
      <ol className="wf-table">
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
      <button className="btn primary wf-next" onClick={() => act('next')}>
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
  const helpers = s.helpers ?? []; // names that get the ✨ Paint me! button
  const host = useBuzzHost();
  const phones = phoneNames(host).slice(0, G.MAX_PLAYERS);
  const computer = bots.slice(0, G.MAX_PLAYERS - phones.length);
  const total = phones.length + computer.length;
  const everybody = [...phones.map((name) => ({ name, piece: pieceOf(name), helper: helpers.includes(name.toLowerCase()) })), ...computer.map((name) => ({ name, bot: true }))];
  const colors = playerColors(everybody, G.COLORS);
  const options = {
    seekers: [['auto', `Automatic (${G.autoSeekers(Math.max(2, total))} for ${Math.max(2, total)} players)`], [1, '1'], [2, '2'], [3, '3']],
    rounds: [['all', 'Until everyone has been a seeker'], [1, '1'], [2, '2'], [3, '3'], [5, '5']],
    hide: config.hideOptions.map((n) => [n, secs(n * 1000) + (n < 60 ? ' seconds' : ' minutes')]),
    seek: config.seekOptions.map((n) => [n, `${n / 60} minutes`]),
    whistle: Object.entries(config.whistles).map(([k, w]) => [k, w.label]),
    sprays: config.sprayOptions.map((n) => [n, n === 1 ? '1 spray' : `${n} sprays`]),
  };
  const pick = (label, key) => (
    <label className="wf-option">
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
    <label className="wf-option check">
      <input type="checkbox" checked={s[key]} onChange={(e) => set({ [key]: e.target.checked })} />
      <span>{label}</span>
    </label>
  );
  const ok = phones.length >= 1 && total >= 2;
  return (
    <form
      className="setup wf-setup"
      onSubmit={(e) => {
        e.preventDefault();
        if (ok) onStart(everybody, s);
      }}
    >
      <h1 className="logo wf-logo">Wallflowers</h1>
      <p className="wf-tagline">Paint yourself. Hold still. Don't whistle.</p>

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
      {phones.map((n, i) => (
        <div className="team-row" key={n}>
          <span className="phone-player" style={{ '--me': colors[i] }}>
            <i className="wf-dot" /> {n}
          </span>
          <button
            type="button"
            className={`btn small ${helpers.includes(n.toLowerCase()) ? 'primary' : ''}`}
            aria-pressed={helpers.includes(n.toLowerCase())}
            title="For little ones: adds a button that paints them to match whatever is behind them"
            onClick={() => set({ helpers: helpers.includes(n.toLowerCase()) ? helpers.filter((h) => h !== n.toLowerCase()) : [...helpers, n.toLowerCase()] })}
          >
            ✨ Paint helper
          </button>
          <button type="button" className="btn small" onClick={() => removePhone(n)} aria-label={`Remove ${n}`}>
            ✕
          </button>
        </div>
      ))}
      {computer.map((n, i) => (
        <div className="team-row" key={n}>
          <span className="phone-player" style={{ '--me': colors[phones.length + i] }}>
            <i className="wf-dot" /> {n}
          </span>
          <button type="button" className="btn small" onClick={() => setBots(bots.filter((b) => b !== n))} aria-label={`Remove ${n}`}>
            ✕
          </button>
        </div>
      ))}
      {bots.length < BOTS.length && total < G.MAX_PLAYERS && (
        <button type="button" className="btn small" onClick={() => setBots([...bots, BOTS.find((b) => !bots.includes(b))])}>
          + Add a computer player
        </button>
      )}
      <p className="muted">🗳️ No need to pick a map: everybody votes for one before every round.</p>
      <div className="wf-options">
        {pick('Seekers', 'seekers')}
        {pick('Rounds', 'rounds')}
        {pick('Time to hide and paint', 'hide')}
        {pick('Time to hunt', 'seek')}
        {pick('A hider is out after', 'sprays')}
        {pick('Hiders whistle', 'whistle')}
        {check('Small things lying around, like cones, chairs and boxes (the house and the museum always have theirs)', 'clutter')}
        {check(`Unlimited sprays for seekers (off: ${config.spray.tank} sprays, and one back every ${config.spray.refill} seconds)`, 'endless')}
        {check('Show seekers which way a whistle came from (easier)', 'arrows')}
        {check('Security cameras on the TV during the hunt', 'cams')}
      </div>
      <button type="submit" className="btn primary" disabled={!ok}>
        Next: how to play ▶
      </button>
      {!ok && <p className="muted">{phones.length ? 'You need at least two players. Add a computer player to try it alone.' : 'At least one phone needs to join, because everyone plays on their own phone.'}</p>}
      <p className="muted">
        ✨ Paint helper is for little ones: a button that paints them like whatever is behind them.
      </p>
      <MusicCredit lines={config.musicCredit} />
    </form>
  );
}
