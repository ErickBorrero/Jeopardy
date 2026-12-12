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

export class Peer extends BasePeer {
  constructor(id) {
    super(id ?? undefined, serverOptions);
  }
}

export const peerIdFor = (code) => PREFIX + code.toLowerCase();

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
