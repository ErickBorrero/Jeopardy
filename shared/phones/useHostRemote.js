// Phone side of a host remote: connects to the TV as the host and keeps
// reconnecting if the phone sleeps or the Wi-Fi blips.
// Returns { status, info, buzz, press, reclaim }. status: connecting | connected | missing | replaced
// (replaced: the host remote was opened in another tab on this phone; reclaim() takes it back).
// send: the same as press, without the buzz in the hand (for typing).
import { useEffect, useRef, useState } from 'react';
import { Peer, keepAlive, loadRelay, peerIdFor } from './peer.js';

// onLive (optional): hears the TV's quick updates (sendLive), e.g. where everyone is in the Labyrinth.
export default function useHostRemote(code, onLive) {
  const onLiveRef = useRef(onLive);
  onLiveRef.current = onLive;
  const [status, setStatus] = useState('connecting');
  const [info, setInfo] = useState(null);
  const [buzz, setBuzz] = useState(null);
  const connRef = useRef(null);
  const reclaimRef = useRef(() => {});

  useEffect(() => {
    let dead = false;
    let peer = null;
    let retry = null;
    let stopAlive = () => {};
    let standAside = false;
    const again = (ms = 2000) => {
      clearTimeout(retry);
      if (!dead && !standAside) retry = setTimeout(connect, ms);
    };
    function connect() {
      if (dead || standAside || !peer || peer.destroyed) return;
      if (peer.disconnected) {
        peer.reconnect();
        return again();
      }
      stopAlive();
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
        stopAlive = keepAlive(conn, 'remote', () => {
          if (connRef.current !== conn) return;
          conn.close();
          setStatus('connecting');
          again(500);
        });
        conn.send({ type: 'host' });
      });
      conn.on('data', (msg) => {
        if (msg?.type === 'replaced') {
          standAside = true;
          stopAlive();
          setStatus('replaced');
          return;
        }
        if (msg?.type === 'live') return void onLiveRef.current?.(msg.data);
        if (msg?.type !== 'host') return;
        // got: when it arrived, to line this phone's clock up with the TV's (info.now).
        setInfo(msg.info && { ...msg.info, got: Date.now() });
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
    reclaimRef.current = () => {
      standAside = false;
      setStatus('connecting');
      connect();
    };
    return () => {
      dead = true;
      stopAlive();
      clearTimeout(retry);
      document.removeEventListener('visibilitychange', onVisible);
      peer?.destroy();
    };
  }, [code]);

  const send = (action, arg) => connRef.current?.open && connRef.current.send({ type: 'remote', action, arg });
  const press = (action, arg) => {
    send(action, arg);
    navigator.vibrate?.(30);
  };

  return { status, info, buzz, press, send, reclaim: () => reclaimRef.current() };
}
