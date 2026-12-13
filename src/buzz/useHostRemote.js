// Phone side of a host remote: connects to the TV as the host and keeps
// reconnecting if the phone sleeps or the Wi-Fi blips.
// Returns { status, info, buzz, press }. status: connecting | connected | missing
import { useEffect, useRef, useState } from 'react';
import { Peer, loadRelay, peerIdFor } from './peer.js';

export default function useHostRemote(code) {
  const [status, setStatus] = useState('connecting');
  const [info, setInfo] = useState(null);
  const [buzz, setBuzz] = useState(null);
  const connRef = useRef(null);

  useEffect(() => {
    let dead = false;
    let peer = null;
    let retry = null;
    const again = (ms = 2000) => {
      clearTimeout(retry);
      if (!dead) retry = setTimeout(connect, ms);
    };
    function connect() {
      if (dead || !peer || peer.destroyed) return;
      if (peer.disconnected) {
        peer.reconnect();
        return again();
      }
      connRef.current?.close();
      const conn = peer.connect(peerIdFor(code), { reliable: true });
      connRef.current = conn;
      const giveUp = setTimeout(() => {
        if (connRef.current === conn && !conn.open) {
          conn.close();
          again(500);
        }
      }, 10000);
      conn.on('open', () => {
        clearTimeout(giveUp);
        setStatus('connected');
        conn.send({ type: 'host' });
      });
      conn.on('data', (msg) => {
        if (msg?.type !== 'host') return;
        setInfo(msg.info);
        setBuzz(msg.buzz);
      });
      conn.on('close', () => {
        if (connRef.current !== conn) return;
        setStatus('connecting');
        again();
      });
    }
    loadRelay().then(() => {
      if (dead) return;
      peer = new Peer();
      peer.on('open', connect);
      peer.on('error', (err) => {
        setStatus(err.type === 'peer-unavailable' ? 'missing' : 'connecting');
        again(3000);
      });
    });
    const onVisible = () => document.visibilityState === 'visible' && !connRef.current?.open && connect();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      dead = true;
      clearTimeout(retry);
      document.removeEventListener('visibilitychange', onVisible);
      peer?.destroy();
    };
  }, [code]);

  const press = (action, arg) => {
    if (connRef.current?.open) connRef.current.send({ type: 'remote', action, arg });
    navigator.vibrate?.(30);
  };

  return { status, info, buzz, press };
}
