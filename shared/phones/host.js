// The TV side of the phone buzzers. It lives outside React (one per page) so
// re-renders never drop the connection. Components read it with useBuzzHost().
import { useSyncExternalStore } from 'react';
import { Peer, STALE_MS, loadRelay, newRoomCode, peerIdFor } from './peer.js';
import { playSound } from '../sounds.js';
import { SPANISH_KINDS } from './langs.js';
import { Trips } from './smooth.js';
import { PAWNS, TEAM_PAWNS } from './pawns.js';

const CODE_KEY = 'jeopardy-room';
const ON_KEY = 'jeopardy-buzzers-on';

// opening: the host pressed "open", and buzzing opens after a short random delay
// so nobody can time their taps to the keypress.
const idleBuzz = { open: false, opening: false, winner: null, winnerName: null, lockedOut: [] };
const OPEN_DELAY = [500, 2000]; // ms
let openTimer = null;

let state = {
  status: 'off', // off | connecting | ready | error
  code: null,
  error: null,
  phones: [], // [{ id, team, name }]
  removed: [], // lowercased names the host took off the setup screen with ✕
  buzz: idleBuzz,
  wager: null, // Daily Double wager asked of a team's phones: { team, min, max, amount }
  final: null, // Final Jeopardy: { stage: 'wager'|'answer'|'done', category, maxes, wagers, answers }
  // A question every phone answers once (Millionaire's Fastest Finger and Ask the Audience):
  // { id, kind: 'order'|'vote', options, hidden, exclude, open, openedAt, responses: { key: { value, ms, team, name } } }
  poll: null,
};
// extra: whatever else a game wants the phones to see (e.g. who is in Millionaire's hot seat).
// secrets: { team index: anything } that only that team's phones see (e.g. Wavelength's target for the hinter). A function gets asked
// for every phone by itself: it's called with { kids } (that phone has its kids' help on).
let game = { phase: null, teams: [], kind: 'jeopardy', extra: null, secrets: null };
// Host remote (a phone that runs the game, e.g. Family Feud): what it should show,
// and who wants to hear about the buttons it presses.
let hostInfo = null;
// Which language each player's phone is in: { lowercased name: 'en' | 'es' }. Remembered on this computer.
const LANG_KEY = 'phone-langs';
let langs = {};
try {
  langs = JSON.parse(localStorage.getItem(LANG_KEY)) ?? {};
} catch {
  /* storage unavailable */
}
const langFor = (entry) => langs[nameKey(entry.name)] ?? entry.lang ?? 'en';
// extra.onePhone: this time every team plays on one phone, its buzzer. It joins without a name, and goes by its team's.
// Such a game gives syncGame its teams on the setup screen already (phase 'setup'): that's when the phones pick theirs.
export const onePhonePerTeam = () => Boolean(game.extra?.onePhone);
const goesBy = (entry) => (onePhonePerTeam() ? game.teams[entry.team]?.name ?? '' : entry.name);
function saveLang(name, lang) {
  langs = { ...langs, [nameKey(name)]: lang };
  try {
    localStorage.setItem(LANG_KEY, JSON.stringify(langs));
  } catch {
    /* storage unavailable */
  }
}
const remoteListeners = new Set();
// Players' phones can send game actions too (e.g. Millionaire's contestant picking an answer).
const playerListeners = new Set();
// The sound when a phone buzzes in. Each game can set its own with setBuzzSound().
let buzzSound = () => playSound('buzz');
let peer = null;
const conns = new Map(); // connectionId -> { conn, team }
// Phones the TV put on a team itself (Millionaire's Teams): { lowercased name: team index }.
// Those phones land on their team when the game starts, and again after a refresh.
let phoneTeams = null;
const assignedTeam = (name) => {
  const t = phoneTeams?.[(name || '').trim().toLowerCase()];
  return Number.isInteger(t) && t >= 0 && t < game.teams.length ? t : null;
};
// Family Feud's face-off: only these players can buzz, e.g. { 0: 'mom', 1: 'dad' }
// (lowercased names; a team that isn't listed: anyone on it). null: anyone can buzz.
let buzzers = null;
let buzzerNames = null; // the same, as typed (for the phones to show)
const listeners = new Set();

function emit(patch = {}) {
  state = {
    ...state,
    ...patch,
    phones: [...conns.entries()].filter(([, c]) => c.role !== 'host').map(([id, c]) => ({ id, team: c.team, name: goesBy(c), lang: langFor(c), color: pawnOf(c) })),
    remotes: [...conns.values()].filter((c) => c.role === 'host').length,
  };
  listeners.forEach((l) => l());
}

// Are the phones on teams (and not each one a player of its own)?
export const onTeams = () => game.teams.length > 0 && (!SOLO_KINDS.includes(game.kind) || Boolean(game.extra?.teams));
// Each player's game piece, by name: { lowercased name: color }. They pick the color on their phone until the game starts.
const pawns = new Map();
export const pieceOf = (name) => pawns.get(nameKey(name)) ?? null;
// The color of each team's pieces. A team can be one player under their own name: that's the color they picked.
export const teamPieces = () => piecesFor(game.teams.map((t) => t.name));
export function piecesFor(teamNames) {
  const own = teamNames.map(pieceOf);
  const rest = TEAM_PAWNS.filter((c) => !own.includes(c));
  return own.map((c) => c ?? rest.shift() ?? TEAM_PAWNS[0]);
}

// The colors a player can have: the ones nobody else has. Somebody whose phone went to sleep keeps theirs for as long as
// there's another one to pick, and with more players than colors two people can have the same.
function openColors(key) {
  const here = new Set([...conns.values()].filter((c) => c.role !== 'host').map((c) => nameKey(c.name)));
  const others = [...pawns].filter(([k]) => k !== key);
  const without = (list) => PAWNS.filter((c) => !list.some(([, taken]) => taken === c));
  const own = pawns.get(key);
  return [without(others), without(others.filter(([k]) => here.has(k)))].find((list) => list.some((c) => c !== own)) ?? PAWNS;
}
function takeColor(key, color) {
  const here = new Set([...conns.values()].map((c) => nameKey(c.name)));
  // It was still kept for somebody who's away: they get another one when they're back.
  pawns.forEach((c, k) => c === color && k !== key && !here.has(k) && pawns.delete(k));
  pawns.set(key, color);
}
// The next color to the left (-1) or the right (1).
function colorAt(key, step) {
  const open = openColors(key);
  const from = PAWNS.indexOf(pawns.get(key));
  for (let k = 1; k <= PAWNS.length; k++) {
    const c = PAWNS[(from + step * k + PAWNS.length * k) % PAWNS.length];
    if (open.includes(c)) return c;
  }
}
// A player's first color on this TV: the one they had before, if nobody has it, or else the first that's open.
function firstColor(key, wanted) {
  const open = openColors(key);
  if (open.includes(wanted)) return wanted;
  const count = (c) => [...pawns.values()].filter((x) => x === c).length;
  return open.reduce((best, c) => (count(c) < count(best) ? c : best));
}
function pawnOf(entry) {
  if (onePhonePerTeam()) return entry.team != null ? teamPieces()[entry.team] : null;
  const key = nameKey(entry.name);
  if (!key) return null;
  if (onTeams() && entry.team != null) return teamPieces()[entry.team];
  if (!pawns.has(key)) takeColor(key, firstColor(key));
  return pawns.get(key);
}
// Somebody typed another name on their phone: the piece stays theirs, and the old name doesn't hold on to its color.
function renamePawn(was, name, wanted) {
  const key = nameKey(name);
  if (was === key) return;
  const color = pawns.get(was);
  if (was && ![...conns.values()].some((c) => nameKey(c.name) === was)) pawns.delete(was);
  if (key && !pawns.has(key)) takeColor(key, firstColor(key, color ?? wanted));
}
// Until the game starts, a phone has two arrows. These are the colors behind them.
const arrowsFor = (entry) => (game.teams.length || !nameKey(entry.name) ? null : [colorAt(nameKey(entry.name), -1), colorAt(nameKey(entry.name), 1)]);

// Is another phone on the same player? Only matters when every phone is one player; before the
// game starts, it's two phones with the same name.
const SOLO_KINDS = ['wavelength', 'codenames', 'labyrinth', 'bingo', 'ladder', 'wallflowers', 'battleship', 'pyramid', 'prophunt', 'night'];
function isShared(entry) {
  // extra.teams: this time the phones are on teams (Battleship's Two teams).
  if (!SOLO_KINDS.includes(game.kind) || game.extra?.teams) return false;
  const mine = game.teams.length ? entry.team : nameKey(entry.name);
  if (mine == null || mine === '') return false;
  return [...conns.values()].some((c) => c !== entry && c.role !== 'host' && c.conn.open && (game.teams.length ? c.team : nameKey(c.name)) === mine);
}

// One phone per team: the color of each team's piece, and whether the team has a phone already (not counting this one).
const spotsFor = (entry) => teamPieces().map((color, i) => ({ color, taken: [...conns.values()].some((c) => c !== entry && c.role !== 'host' && c.conn.open && c.team === i) }));

function secretOf(entry) {
  const secret = entry.team != null ? game.secrets?.[entry.team] : null;
  return (typeof secret === 'function' ? secret({ kids: Boolean(entry.kids) }) : secret) ?? null;
}

// now: the TV's clock, so phones can show timers that match it (Chain Reaction's race clocks).
const snapshotFor = (entry) => entry.role === 'host' ? { type: 'host', info: hostInfo && { ...hostInfo, now: Date.now() }, buzz: state.buzz } : ({
  type: 'state',
  now: Date.now(),
  kind: game.kind,
  phase: game.phase,
  teams: game.teams,
  buzz: state.buzz,
  wager: state.wager && { team: state.wager.team, min: state.wager.min, max: state.wager.max },
  // Each phone only sees its own team's Final Jeopardy wager and answer.
  final: state.final && {
    stage: state.final.stage,
    category: state.final.category,
    max: state.final.maxes[entry.team] ?? 0,
    wager: state.final.wagers[entry.team] ?? null,
    answer: state.final.answers[entry.team] ?? null,
    // In Spanish: the clue once it's up on the TV, and its answer at the end.
    es: state.final.es && {
      category: state.final.es.category,
      clue: state.final.stage === 'wager' ? null : state.final.es.clue,
      solution: state.final.stage === 'done' ? state.final.es.answer : null,
    },
  },
  poll: state.poll && {
    id: state.poll.id,
    kind: state.poll.kind,
    options: pollFor(state.poll, entry.team).options,
    prompt: pollFor(state.poll, entry.team).prompt,
    lang: pollFor(state.poll, entry.team).lang ?? null,
    es: pollFor(state.poll, entry.team).es ?? null,
    hidden: state.poll.hidden,
    open: state.poll.open,
    excluded: state.poll.exclude.includes(entry.team),
    mine: state.poll.responses[pollKey(entry, state.poll.kind)]?.value ?? null,
  },
  extra: game.extra,
  secret: secretOf(entry),
  kids: Boolean(entry.kids),
  you: entry.team,
  me: entry.name,
  color: pawnOf(entry),
  arrows: arrowsFor(entry),
  lang: langFor(entry),
  shared: isShared(entry),
  ...(onePhonePerTeam() && { spots: spotsFor(entry) }),
  buzzers: buzzerNames,
});

// Fastest Finger: one answer per player (team). Ask the Audience: one vote per phone, so every
// member of a team gets a say, and phones not on a team can still vote.
// byTeam: a different question for some teams (Millionaire's Fastest Finger with mixed question sets).
const pollFor = (p, team) => (team != null && p.byTeam?.[team]) || { options: p.options, prompt: p.prompt ?? null };
const pollKey = (entry, kind) => (kind !== 'vote' && entry.team != null ? `t${entry.team}` : `c${entry.id}`);

function send(entry) {
  if (entry.conn.open) entry.conn.send(snapshotFor(entry));
}
const broadcast = () => conns.forEach(send);

function setBuzz(buzz) {
  clearTimeout(openTimer);
  emit({ buzz });
  broadcast();
}

// Forget a connection (and close it, in case the phone is still there).
function drop(id) {
  const entry = conns.get(id);
  if (!entry) return;
  conns.delete(id);
  try {
    entry.conn.close();
  } catch {
    /* already gone */
  }
  emit();
  broadcast();
}

// Every few seconds: forget phones that stopped checking in, or whose connection died.
let sweepTimer = null;
function sweep() {
  const now = Date.now();
  conns.forEach((entry, id) => {
    const pc = entry.conn.peerConnection;
    const broken = pc && ['failed', 'closed'].includes(pc.connectionState ?? pc.iceConnectionState);
    // Phones check in every few seconds; one that's been quiet this long is gone (or stuck).
    if (broken || now - entry.seen > STALE_MS) drop(id);
  });
}

function handle(id, msg) {
  const entry = conns.get(id);
  if (!entry || !msg) return;
  entry.seen = Date.now();
  const late = (entry.trips ??= new Trips()).late(msg.at);
  if (msg.type === 'ping') {
    if (entry.conn.open) entry.conn.send({ type: 'pong' });
  } else if (msg.type === 'hello') {
    // The same browser connecting again (a retry, a refresh, another tab): the new
    // connection takes the old one's place. The old tab is told why it was let go.
    entry.device = typeof msg.device === 'string' ? msg.device.slice(0, 40) : null;
    entry.kind = msg.kind === 'remote' ? 'remote' : 'player';
    // The state sent the moment the connection opened sometimes never arrives, which left the phone
    // on "Connecting…" for good. By now it's surely listening, so send it again.
    send(entry);
    if (!entry.device) return;
    conns.forEach((other, otherId) => {
      if (otherId === id || other.device !== entry.device || other.kind !== entry.kind) return;
      if (other.conn.open) other.conn.send({ type: 'replaced' });
      conns.delete(otherId);
      setTimeout(() => {
        try {
          other.conn.close();
        } catch {
          /* already gone */
        }
      }, 300);
    });
    emit();
  } else if (msg.type === 'host') {
    entry.role = 'host';
    entry.team = null;
    emit();
    send(entry);
  } else if (msg.type === 'remote') {
    if (entry.role === 'host' && typeof msg.action === 'string') remoteListeners.forEach((l) => l(msg.action, msg.arg));
  } else if (msg.type === 'player') {
    if (entry.team != null && typeof msg.action === 'string') playerListeners.forEach((l) => l(entry.team, msg.action, msg.arg, entry.name, late));
  } else if (msg.type === 'join') {
    const t = msg.team;
    const was = nameKey(entry.name);
    entry.name = typeof msg.name === 'string' ? msg.name.trim().slice(0, 20) : '';
    renamePawn(was, entry.name, msg.color);
    entry.team = Number.isInteger(t) && t >= 0 && t < game.teams.length ? t : null;
    // auto: the phone is (re)joining on its own, so it goes back to the team the TV gave it.
    if (entry.team == null && msg.auto) entry.team = assignedTeam(entry.name);
    // back: somebody opened the page or typed their name just now, so a removed player is back on
    // purpose. (A phone that only lost its connection for a moment stays removed.)
    if (msg.back) restorePhone(entry.name);
    // A phone that was in Spanish somewhere else, unless this TV already knows better.
    if (msg.lang === 'es' && entry.name && langs[nameKey(entry.name)] == null) saveLang(entry.name, 'es');
    emit();
    broadcast(); // everyone: another phone may be on this player now, or no longer
  } else if (msg.type === 'lang') {
    entry.lang = msg.lang === 'es' ? 'es' : 'en';
    if (entry.name) saveLang(entry.name, entry.lang);
    emit();
    broadcast();
  } else if (msg.type === 'kids') {
    // This one phone gets a kid's help (Battleship). It's nobody else's business, so only that phone hears back.
    entry.kids = Boolean(msg.on);
    send(entry);
  } else if (msg.type === 'color') {
    // One step per tap (and not a color), so fast taps all count, however late the phone hears back.
    if (!arrowsFor(entry) || ![-1, 1].includes(msg.step)) return;
    takeColor(nameKey(entry.name), colorAt(nameKey(entry.name), msg.step));
    emit();
    broadcast(); // everyone: what's behind their arrows may have changed
  } else if (msg.type === 'buzz') {
    const t = entry.team;
    const b = state.buzz;
    if (t == null || !b.open || b.winner != null || b.lockedOut.includes(t)) return;
    if (buzzers?.[t] && buzzers[t] !== (entry.name || '').trim().toLowerCase()) return;
    buzzSound();
    setBuzz({ ...b, open: false, winner: t, winnerName: entry.name || null });
  } else if (msg.type === 'finalWager' || msg.type === 'finalAnswer') {
    const f = state.final;
    const t = entry.team;
    if (!f || t == null) return;
    if (msg.type === 'finalWager' && f.stage === 'wager') {
      const n = Math.round(Number(msg.amount));
      if (!Number.isFinite(n)) return;
      setFinal({ ...f, wagers: { ...f.wagers, [t]: Math.max(0, Math.min(f.maxes[t] ?? 0, n)) } });
    } else if (msg.type === 'finalAnswer' && f.stage === 'answer' && typeof msg.text === 'string') {
      setFinal({ ...f, answers: { ...f.answers, [t]: msg.text.trim().slice(0, 120) } });
    }
  } else if (msg.type === 'poll') {
    const p = state.poll;
    if (!p || !p.open || msg.id !== p.id || p.exclude.includes(entry.team)) return;
    if (p.kind === 'order' && entry.team == null) return;
    const key = pollKey(entry, p.kind);
    if (p.responses[key]) return;
    const v = msg.value;
    const n = pollFor(p, entry.team).options.length;
    const okIndex = (x) => Number.isInteger(x) && x >= 0 && x < n;
    if (p.kind === 'vote' && (!okIndex(v) || p.hidden.includes(v))) return;
    if (p.kind === 'order' && (!Array.isArray(v) || v.length !== n || new Set(v).size !== n || !v.every(okIndex))) return;
    // The phone times itself (fairer on a slow connection), but never more generously than the TV saw.
    const seen = Date.now() - p.openedAt;
    const phoneMs = Math.round(Number(msg.ms));
    const ms = Number.isFinite(phoneMs) && phoneMs >= 0 && phoneMs <= seen + 500 ? phoneMs : seen;
    setPoll({ ...p, responses: { ...p.responses, [key]: { value: v, ms, team: entry.team, name: entry.name } } });
  } else if (msg.type === 'wager') {
    const w = state.wager;
    const amount = Math.round(Number(msg.amount));
    if (!w || w.amount != null || entry.team !== w.team || !Number.isFinite(amount)) return;
    emit({ wager: { ...w, amount: Math.max(w.min, Math.min(w.max, amount)) } });
  }
}

function connect(code, attempt) {
  emit({ status: 'connecting', code, error: null });
  const p = new Peer(peerIdFor(code));
  peer = p;

  p.on('open', () => {
    localStorage.setItem(CODE_KEY, code);
    emit({ status: 'ready' });
  });

  p.on('connection', (conn) => {
    const id = conn.connectionId;
    const gone = () => {
      if (conns.get(id)?.conn === conn) drop(id);
    };
    conn.on('open', () => {
      conns.set(id, { conn, team: null, name: '', id, seen: Date.now() });
      emit();
      send(conns.get(id));
    });
    conn.on('data', (msg) => handle(id, msg));
    conn.on('close', gone);
    conn.on('error', gone);
  });
  clearInterval(sweepTimer);
  sweepTimer = setInterval(sweep, 3000);

  // Lost touch with the PeerJS server (not the phones): ask to be re-registered.
  // Not when we let go of it ourselves: destroy() says 'disconnected' first, and reconnecting then
  // would hold on to the room code, so turning phones back on would need a new one.
  p.on('disconnected', () => {
    if (peer === p && !p.destroyed) p.reconnect();
  });

  p.on('error', (err) => {
    if (peer !== p) return;
    if (err.type === 'unavailable-id') {
      // The code is still held, usually by this same TV from just before a refresh.
      // Give the server a moment to let it go, then pick a fresh code.
      peer = null;
      p.destroy();
      if (attempt < 3) setTimeout(() => peer === null && connect(code, attempt + 1), 2500);
      else connect(newRoomCode(), 0);
    } else if (['network', 'server-error', 'socket-error', 'socket-closed', 'browser-incompatible'].includes(err.type)) {
      emit({ status: 'error', error: "Can't reach the buzzer server. Check this computer's internet connection." });
    }
  });
}

// ---- public API ----

export const buzzersWanted = () => localStorage.getItem(ON_KEY) === '1';

let starting = false;
export async function startHost() {
  localStorage.setItem(ON_KEY, '1');
  if (peer || starting) return;
  starting = true;
  emit({ status: 'connecting', error: null });
  await loadRelay();
  starting = false;
  if (localStorage.getItem(ON_KEY) !== '1' || peer) return; // turned off while loading
  connect(localStorage.getItem(CODE_KEY) || newRoomCode(), 0);
}

export function stopHost() {
  localStorage.setItem(ON_KEY, '0');
  clearInterval(sweepTimer);
  conns.forEach(({ conn }) => conn.close());
  conns.clear();
  const old = peer;
  peer = null;
  old?.destroy();
  state = { ...state, removed: [], buzz: idleBuzz, wager: null, final: null, poll: null };
  emit({ status: 'off', error: null });
}

// The ✕ next to a phone player on a setup screen, and bringing them back. The phone stays
// connected the whole time; phoneNames() just leaves removed players out.
const nameKey = (name) => (name || '').trim().toLowerCase();
export function removePhone(name) {
  const key = nameKey(name);
  if (key && !state.removed.includes(key)) emit({ removed: [...state.removed, key] });
}
export function restorePhone(name) {
  const key = nameKey(name);
  if (state.removed.includes(key)) emit({ removed: state.removed.filter((k) => k !== key) });
}
export function restoreAllPhones() {
  if (state.removed.length) emit({ removed: [] });
}

// A player's phone language, by name (the 🌐 buttons on the TV).
export const langOfPhone = (name) => langs[nameKey(name)] ?? 'en';
export function setPhoneLang(name, lang) {
  saveLang(name, lang === 'es' ? 'es' : 'en');
  emit();
  broadcast();
}
// Does the game on this TV have Spanish for the phones?
export const speaksSpanish = () => SPANISH_KINDS.includes(game.kind);

// Called by App whenever the game changes, so phones see the teams and scores.
export function syncGame(phase, teams, kind = 'jeopardy', extra = null, secrets = null) {
  const names = teams.map((t) => ({ name: t.name, score: t.score }));
  const before = { one: onePhonePerTeam(), count: game.teams.length };
  const changedTeams = JSON.stringify(names.map((t) => t.name)) !== JSON.stringify(game.teams.map((t) => t.name));
  game = { phase, teams: names, kind, extra, secrets };
  const one = onePhonePerTeam();
  if (changedTeams || one !== before.one) {
    // A new game: forget which phone was on which team (phones re-join by name). A team's own phone stays its phone,
    // also when the team gets another name on the setup screen.
    if (!(one && before.one && names.length === before.count)) conns.forEach((c) => (c.team = c.role === 'host' ? null : c.here ? 0 : assignedTeam(c.name)));
    state = { ...state, buzz: idleBuzz, wager: null, final: null, poll: null };
    emit();
  }
  broadcast();
}

// Only the secrets have changed, and nothing else that a phone knows: only the phones that get another one than before hear it.
export function syncSecrets(secrets) {
  const phones = [...conns.values()].filter((c) => c.role !== 'host' && c.team != null);
  const heard = () => phones.map((c) => JSON.stringify(secretOf(c)));
  const before = heard();
  game = { ...game, secrets };
  heard().forEach((now, i) => now !== before[i] && send(phones[i]));
}

// Which team the TV put each phone on, by player name (null: phones pick their own team).
// Call it before syncGame so the phones land on their teams as the game starts.
export function setPhoneTeams(map) {
  const was = JSON.stringify(phoneTeams);
  phoneTeams = map && Object.keys(map).length ? map : null;
  if (JSON.stringify(phoneTeams) === was || !game.teams.length) return;
  // Mid-game change (the host moved someone): move the phones that were put on a team.
  conns.forEach((c) => {
    const t = assignedTeam(c.name);
    if (c.role !== 'host' && t != null) c.team = t;
  });
  emit();
  broadcast();
}

function openAfterDelay(buzz) {
  setBuzz({ ...buzz, open: false, opening: true, winner: null, winnerName: null });
  const [min, max] = OPEN_DELAY;
  openTimer = setTimeout(() => setBuzz({ ...state.buzz, open: true, opening: false }), min + Math.random() * (max - min));
}

export const openBuzzing = () => openAfterDelay(state.buzz);
// Without the wait (Family Feud: the question coming up is the signal, for both players at once).
export const openBuzzingNow = () => setBuzz({ ...idleBuzz, open: true });
// Somebody buzzed in earlier (the TV was refreshed, or the host took a step back): show it again.
export const showBuzz = (team, name) => setBuzz({ ...idleBuzz, winner: team, winnerName: name || null });

// Who may buzz (Family Feud's face-off): { team index: player name } or null for anyone.
// Names are shown on the phones, so each phone knows whether it's up.
export function setBuzzers(map) {
  const next = map && Object.keys(map).length ? Object.fromEntries(Object.entries(map).map(([t, n]) => [t, n.trim().toLowerCase()])) : null;
  if (JSON.stringify(map ?? null) === JSON.stringify(buzzerNames)) return;
  buzzers = next;
  buzzerNames = next ? map : null;
  broadcast();
}

// Wrong answer: lock that team out and let the others buzz in.
export function lockOut(team) {
  const lockedOut = [...new Set([...state.buzz.lockedOut, team])];
  const anyoneLeft = game.teams.some((_, i) => !lockedOut.includes(i));
  if (anyoneLeft) openAfterDelay({ ...state.buzz, lockedOut });
  else setBuzz({ ...idleBuzz, lockedOut });
}

export const closeBuzzing = () => setBuzz({ ...state.buzz, open: false, opening: false });
export const resetBuzz = () => setBuzz(idleBuzz);

// Daily Double: let the team's phones enter the wager. The TV picks up the amount
// from useBuzzHost().wager.amount.
export function requestWager(team, min, max) {
  emit({ wager: { team, min, max, amount: null } });
  broadcast();
}
// Final Jeopardy on the phones.
function setFinal(final) {
  emit({ final });
  broadcast();
}
// es: the same in Spanish, { category, clue, answer }, for the phones that want it.
export function startFinal(category, maxes, es = null) {
  setFinal({ stage: 'wager', category, es, maxes, wagers: {}, answers: {} });
}
export function setFinalStage(stage) {
  if (state.final) setFinal({ ...state.final, stage });
}
export function endFinal() {
  if (state.final) setFinal(null);
}

export function clearWager() {
  if (!state.wager) return;
  emit({ wager: null });
  broadcast();
}

// Phone polls. kind 'vote': pick one option (hidden ones can't be picked).
// kind 'order': put every option in order (players on a team only). exclude: teams that sit it out.
// prompt: the question shown on the phones (optional). byTeam: { team: { options, prompt } } for
// teams that get a different question from everyone else.
function setPoll(poll) {
  emit({ poll });
  broadcast();
}
export function startPoll({ kind, options, prompt = null, byTeam = null, hidden = [], exclude = [] }) {
  const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  setPoll({ id, kind, options, prompt, byTeam, hidden, exclude, open: true, openedAt: Date.now(), responses: {} });
}
export function closePoll() {
  if (state.poll?.open) setPoll({ ...state.poll, open: false });
}
export function endPoll() {
  if (state.poll) setPoll(null);
}

// To look at the join screen without phones (?game=…&demo=join): these people are in, and they stay in.
// code: also say that phones are on, with this code, for a setup screen (Battleship's &demo=setup).
export function pretendPhones(names, code = null) {
  const conn = { open: true, send: () => {}, close: () => {} };
  names.forEach((name) => conns.set(`pretend ${name}`, { conn, team: null, name, id: `pretend ${name}`, seen: Infinity }));
  emit(code ? { status: 'ready', code } : {});
}

// And one phone on this very page (…&phone), so that needs no connection either. A phone uses it like a Peer (peer.js).
export class PeerHere {
  on(name, hear) {
    if (name === 'open') setTimeout(hear, 0);
  }
  connect() {
    const ears = {};
    const tell = (name, msg) => ears[name]?.forEach((hear) => hear(msg && structuredClone(msg)));
    const line = { open: false, on: (name, hear) => (ears[name] ??= []).push(hear), send: (msg) => handle('phone', structuredClone(msg)), close: () => {} };
    setTimeout(() => {
      line.open = true;
      conns.set('phone', { conn: { open: true, send: (msg) => tell('data', msg), close: () => {} }, team: null, name: '', id: 'phone', seen: Infinity });
      tell('open');
      send(conns.get('phone'));
    }, 0);
    return line;
  }
  destroy() {}
}

// Playing right on a phone (shared/play.js): this page is the TV and the only phone at once. The game
// sees one phone on its first player, and that phone's messages go straight to onMessage(msg).
// Returns { send(msg), stop() }, like a phone's connection.
export function playHere(onMessage) {
  const conn = { open: true, send: (msg) => onMessage(structuredClone(msg)), close: () => {} };
  conns.set('here', { conn, team: 0, name: 'You', id: 'here', here: true, seen: Infinity });
  emit();
  send(conns.get('here'));
  return {
    send: (msg) => handle('here', msg),
    stop: () => {
      if (conns.get('here')?.conn !== conn) return;
      conns.delete('here');
      emit();
    },
  };
}

export function setBuzzSound(play) {
  buzzSound = play;
}

// Host remote: the TV tells the remote what to show...
export function setHostInfo(info) {
  hostInfo = info;
  conns.forEach((c) => c.role === 'host' && send(c));
}
// ...and hears about its button presses: callback(action, arg).
export function onRemote(callback) {
  remoteListeners.add(callback);
  return () => remoteListeners.delete(callback);
}

// Quick updates that change many times a second (where everyone is in the Labyrinth), sent to every
// phone and host remote without the rest of the game's state.
export function sendLive(data) {
  conns.forEach((c) => c.conn.open && c.conn.send({ type: 'live', data }));
}

// The same, to one player's phone only (Wallflowers: a seeker must not get where the hiders are).
export function sendLiveTo(team, data) {
  conns.forEach((c) => c.role !== 'host' && c.team === team && c.conn.open && c.conn.send({ type: 'live', data }));
}

// ...and from players' phones: callback(team, action, arg, name, late). The game decides what each player may do.
// late: how many ms later than usual it got here (see smooth.js).
export function onPlayer(callback) {
  playerListeners.add(callback);
  return () => playerListeners.delete(callback);
}

// How every phone is connected, for when a game is laggy: { id: { ms, bumps, way } }.
// ms: how long a message takes there and back. bumps: how late the worst one of the last seconds was.
// way: 'relay', 'around' (not straight over the Wi-Fi: a phone on mobile data, or a Wi-Fi that keeps devices apart),
// or null for straight to the TV.
export async function checkLines() {
  const lines = {};
  await Promise.all(
    [...conns].map(async ([id, { conn, trips }]) => {
      const all = new Map(await conn.peerConnection?.getStats());
      const list = [...all.values()];
      const pair = all.get(list.find((s) => s.type === 'transport')?.selectedCandidatePairId) ?? list.find((s) => s.type === 'candidate-pair' && s.nominated && s.state === 'succeeded');
      const ends = [pair?.localCandidateId, pair?.remoteCandidateId].map((c) => all.get(c)?.candidateType);
      const way = ends.includes('relay') ? 'relay' : ends.includes('srflx') ? 'around' : null;
      lines[id] = { ms: pair?.currentRoundTripTime == null ? null : Math.round(pair.currentRoundTripTime * 1000), bumps: Math.round(trips?.worst ?? 0), way };
    })
  );
  return lines;
}

const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export const useBuzzHost = () => useSyncExternalStore(subscribe, () => state);
