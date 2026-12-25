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
// Turn one on in Netlify's environment variables, with a free account from one of these:
//   ExpressTURN: VITE_TURN_SERVER, VITE_TURN_USERNAME and VITE_TURN_PASSWORD
//   Metered / Open Relay: VITE_TURN_CREDENTIALS_URL, an address that gives out the logins
// Anybody who digs through the site's code can find these, so don't use a password that's used elsewhere.
const STUN = [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }];
let iceServers = [...STUN, ...ownRelay()];
let loading = null;

// Whether somebody set one up. tryRelay() finds out if it works.
export const wantsRelay = Boolean(env.VITE_TURN_SERVER || env.VITE_TURN_CREDENTIALS_URL);

function ownRelay() {
  const { VITE_TURN_SERVER: server, VITE_TURN_USERNAME: username, VITE_TURN_PASSWORD: credential } = env;
  // However it was copied: "turn:relay1.expressturn.com:3478?transport=udp" or just "relay1.expressturn.com"
  const [, host, port = 3478] = server?.trim().match(/^(?:turns?:)?([^:/?]+)(?::(\d+))?/) ?? [];
  if (!host || !username || !credential) return [];
  return [{ urls: ['udp', 'tcp'].map((t) => `turn:${host}:${port}?transport=${t}`), username: username.trim(), credential: credential.trim() }];
}

export function loadRelay() {
  const url = env.VITE_TURN_CREDENTIALS_URL;
  if (!url) return Promise.resolve();
  if (!loading) {
    const asked = fetch(url)
      .then((r) => (r.ok ? r.json() : []))
      .then((servers) => {
        if (Array.isArray(servers) && servers.length) iceServers = [...iceServers, ...servers];
      })
      .catch(() => {});
    // Connecting waits for this, so when there's no answer, go on without the relay.
    loading = Promise.race([asked, new Promise((r) => setTimeout(r, 4000))]);
  }
  return loading;
}

// Does the relay work? Asks it for a way in, like a phone that needs one does. A wrong address or login, or a Wi-Fi
// that blocks it, gives false. The 📱 panel shows it, because nobody notices until a phone needs it.
export async function tryRelay() {
  await loadRelay();
  const relays = iceServers.slice(STUN.length);
  if (!relays.length) return false;
  const line = new RTCPeerConnection({ iceServers: relays, iceTransportPolicy: 'relay' });
  try {
    const way = new Promise((r) => (line.onicecandidate = (e) => e.candidate?.candidate && r(true)));
    line.createDataChannel('test');
    await line.setLocalDescription();
    return await Promise.race([way, new Promise((r) => setTimeout(r, 8000, false))]);
  } catch {
    return false;
  } finally {
    line.close();
  }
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
    conn.send({ type: 'ping', at: Date.now() });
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
