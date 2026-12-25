// Phone side of a host remote: connects to the TV as the host and keeps
// reconnecting if the phone sleeps or the Wi-Fi blips.
// Returns { status, info, buzz, press, reclaim }. status: connecting | connected | missing | replaced
// (replaced: the host remote was opened in another tab on this phone; reclaim() takes it back).
// send: the same as press, without the buzz in the hand (for typing).
// mic, setMic(on): this phone as the TV's microphone. off | asking | on | blocked (not allowed) | none (this page
// can't use one: phones only allow it on an https address).
import { useEffect, useRef, useState } from 'react';
import { MIC_SOUND, Peer, keepAlive, loadRelay, peerIdFor } from './peer.js';

// onLive (optional): hears the TV's quick updates (sendLive), e.g. where everyone is in the Labyrinth.
export default function useHostRemote(code, onLive) {
  const onLiveRef = useRef(onLive);
  onLiveRef.current = onLive;
  const [status, setStatus] = useState('connecting');
  const [info, setInfo] = useState(null);
  const [buzz, setBuzz] = useState(null);
  const connRef = useRef(null);
  const reclaimRef = useRef(() => {});
  const [mic, setMicState] = useState('off');
  const soundRef = useRef(null);
  const callRef = useRef(() => {}); // sends the microphone's sound to the TV, or hangs up when it's off

  useEffect(() => {
    let dead = false;
    let peer = null;
    let call = null;
    callRef.current = () => {
      const old = call;
      call = null;
      old?.close();
      if (!soundRef.current || !connRef.current?.open) return;
      const mine = (call = peer.call(peerIdFor(code), soundRef.current));
      // Cut off, though the rest of the connection is fine: call again.
      mine?.on('close', () => setTimeout(() => call === mine && callRef.current(), 2000));
    };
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
      let known = false;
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
        // The TV knows this is the host now, so it answers the call.
        if (!known) callRef.current();
        known = true;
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

  const goneRef = useRef(false);
  const hush = () => {
    soundRef.current?.getTracks().forEach((t) => t.stop());
    soundRef.current = null;
  };
  useEffect(() => {
    goneRef.current = false;
    return () => {
      goneRef.current = true;
      hush();
    };
  }, []);
  const setMic = async (on) => {
    hush();
    callRef.current();
    if (!on) return setMicState('off');
    if (!navigator.mediaDevices?.getUserMedia) return setMicState('none');
    setMicState('asking');
    try {
      const sound = await navigator.mediaDevices.getUserMedia({ audio: MIC_SOUND });
      hush();
      soundRef.current = sound;
      if (goneRef.current) return hush();
      // The phone took it away (somebody called, say).
      sound.getAudioTracks()[0].addEventListener('ended', () => soundRef.current === sound && setMic(false));
      setMicState('on');
      callRef.current();
    } catch {
      setMicState('blocked');
    }
  };

  return { status, info, buzz, press, send, mic, setMic, reclaim: () => reclaimRef.current() };
}
