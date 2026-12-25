// Shared helpers for the phone buzzers. The TV and the phones talk to each other
// directly over WebRTC using PeerJS. PeerJS's free cloud server is only used to
// introduce them to each other; game messages go straight between devices.
import BasePeer from 'peerjs';

const PREFIX = 'fam-jeopardy-';
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // no I or O, so codes are easy to read

// Optional: use your own PeerJS server instead of the free cloud one by setting
// VITE_PEER_HOST (and VITE_PEER_PORT / VITE_PEER_PATH) in a .env file.
const env = import.meta.env;
const serverOptions = env.VITE_PEER_HOST
  ? {
      host: env.VITE_PEER_HOST,
      port: Number(env.VITE_PEER_PORT) || 9000,
      path: env.VITE_PEER_PATH || '/',
      secure: env.VITE_PEER_SECURE === 'true',
    }
  : {};

// Relay ("TURN") servers. Phones normally talk to the TV directly, but some phones
// and networks block that, and the messages then have to go through a relay.
// Set VITE_TURN_CREDENTIALS_URL (e.g. in Netlify's environment variables) to the
// credentials URL from a free Metered / Open Relay account to turn this on.
const STUN = [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }];
let iceServers = STUN;
let loading = null;

export const hasRelay = () => iceServers.length > STUN.length;

export function loadRelay() {
  const url = env.VITE_TURN_CREDENTIALS_URL;
  if (!url) return Promise.resolve();
  if (!loading) {
    loading = fetch(url)
      .then((r) => (r.ok ? r.json() : []))
      .then((servers) => {
        if (Array.isArray(servers) && servers.length) iceServers = [...STUN, ...servers];
      })
      .catch(() => {});
  }
  return loading;
}

export class Peer extends BasePeer {
  constructor(id) {
    super(id ?? undefined, { ...serverOptions, config: { iceServers } });
  }
}

export const peerIdFor = (code) => PREFIX + code.toLowerCase();

// A phone as the TV's microphone: people standing around it have to come through as clearly as the one holding it, so
// none of the clean-up that's meant for phone calls.
export const MIC_SOUND = { echoCancellation: false, noiseSuppression: false, autoGainControl: true };

// ---- keeping the phone count honest ----
// A phone whose tab was closed, whose screen locked or whose Wi-Fi dropped often never tells
// the TV it left. So phones check in every few seconds, and the TV forgets any phone it hasn't
// heard from in a while. Each browser also has an id, so a retry, a refresh or a second tab
// takes the place of that browser's old connection instead of counting as another phone.
export const PING_MS = 4000;
export const STALE_MS = 15000;
const DEVICE_KEY = 'buzz-device';
export function deviceId() {
  try {
    let id = localStorage.getItem(DEVICE_KEY);
    if (!id) {
      id = Math.random().toString(36).slice(2) + Date.now().toString(36);
      localStorage.setItem(DEVICE_KEY, id);
    }
    return id;
  } catch {
    return 'x' + Math.random().toString(36).slice(2);
  }
}

// Phone side, once a connection opens: say who we are (kind: 'player' or 'remote') and check in
// every few seconds. onDead() runs if the TV goes quiet (so the phone can reconnect).
// Returns a stop function.
export function keepAlive(conn, kind, onDead) {
  let heard = Date.now();
  const hear = () => (heard = Date.now());
  conn.on('data', hear);
  conn.send({ type: 'hello', device: deviceId(), kind });
  const check = () => {
    if (!conn.open) return;
    if (Date.now() - heard > STALE_MS) {
      stop();
      onDead();
      return;
    }
    conn.send({ type: 'ping' });
  };
  const timer = setInterval(check, PING_MS);
  // Somebody picks the phone up again: don't wait for the next round to find out the TV has let go of it.
  document.addEventListener('visibilitychange', check);
  const stop = () => {
    clearInterval(timer);
    document.removeEventListener('visibilitychange', check);
  };
  return stop;
}

export function newRoomCode() {
  let code = '';
  for (let i = 0; i < 4; i++) code += LETTERS[Math.floor(Math.random() * LETTERS.length)];
  return code;
}

// Addresses phones can use to reach this computer. When the game runs locally
// (localhost), phones need the computer's Wi-Fi address instead; vite.config.js
// works those out and passes them in as __LAN_HOSTS__.
export function joinUrls(code) {
  const { protocol, hostname, port, origin } = window.location;
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(hostname);
  // eslint-disable-next-line no-undef
  const lan = typeof __LAN_HOSTS__ !== 'undefined' ? __LAN_HOSTS__ : [];
  const origins = local && lan.length ? lan.map((h) => `${protocol}//${h}${port ? `:${port}` : ''}`) : [origin];
  return origins.map((o) => `${o}/?room=${code}`);
}
