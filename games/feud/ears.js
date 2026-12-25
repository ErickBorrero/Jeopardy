// Fast Money's ears: turns what the players say into text while the clock runs. The sound comes from the host's
// phone (shared/phones/useHostRemote.js sends it to the TV) or from a microphone on the TV's own computer. Chrome on
// that computer writes it down, which means it sends the sound to Google for as long as it's listening.
//
// Every question gets its own listener. Pressing Next ends one and starts the other at that same moment, so the words
// that take a second to come back still land on the question they were said for.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { langOfPhone } from '../../shared/phones/host.js';
import { MIC_SOUND } from '../../shared/phones/peer.js';
import { answerIn } from './heard.js';

const LANGS = { en: 'en-US', es: 'es-US' };
const TEST_MS = 45000; // how long the test before the clock waits for somebody to say something

const Recognition = () => window.SpeechRecognition || window.webkitSpeechRecognition;
// Can this browser write down a sound that isn't its own microphone? There's no way to ask: Chrome on a computer
// can since version 135, and since 139 it's the only one that has this other new part.
export const canListen = () => Boolean(Recognition() && 'processLocally' in Recognition().prototype);

const PROBLEMS = {
  network: 'The TV can’t reach Google’s speech service. Check its internet.',
  'language-not-supported': 'Chrome doesn’t know this language.',
  'audio-capture': 'No sound is coming in.',
};
const problemFor = (code) => PROBLEMS[code] ?? `Chrome on the TV won’t listen (${code}).`;

// Listens to a sound until it's stopped. onWords(everything heard so far), onProblem(in words).
function listen(track, lang, { onWords, onProblem }) {
  let rec = null;
  let before = ''; // from earlier stretches: Chrome stops by itself after a quiet spell
  let now = '';
  let over = false;
  let again = null;
  const start = (wait = 0) => {
    again = setTimeout(() => {
      now = '';
      let failed = false;
      rec = new (Recognition())();
      rec.lang = LANGS[lang];
      rec.continuous = true;
      rec.interimResults = true;
      rec.onresult = (e) => {
        now = [...e.results].map((r) => r[0].transcript).join(' ');
        onWords(`${before} ${now}`.trim());
      };
      rec.onerror = (e) => {
        if (['no-speech', 'aborted'].includes(e.error)) return;
        failed = true;
        onProblem(problemFor(e.error));
      };
      rec.onend = () => {
        before = `${before} ${now}`.trim();
        if (!over) start(failed ? 1500 : 0);
      };
      try {
        rec.start(track);
      } catch {
        onProblem(problemFor('audio-capture')); // the sound has just gone; a new one comes with a new listener
      }
    }, wait);
  };
  start();
  return {
    // That's all: what was said up to now still comes back as words.
    stop() {
      over = true;
      clearTimeout(again);
      rec?.stop();
    },
    drop() {
      over = true;
      clearTimeout(again);
      onWords = onProblem = () => {};
      rec?.abort();
    },
  };
}

// phoneSound: what the host's phone hears, if its microphone is on.
export function useEars(game, dispatch, phoneSound) {
  const f = game?.phase === 'fast' ? game.fast : null;
  const [ownSound, setOwnSound] = useState(null);
  const [heard, setHeard] = useState(''); // in the test before the clock starts
  const [problem, setProblem] = useState(null);
  const [testing, setTesting] = useState(true);
  const able = useMemo(canListen, []);
  const sound = f && able ? phoneSound ?? ownSound : null;
  const track = sound?.getAudioTracks()[0] ?? null;

  // The language of the player whose turn it is, unless the host says otherwise.
  const player = f?.players?.[f.player] ?? null;
  const [picked, setPicked] = useState(null); // { player, lang }
  const lang = picked && picked.player === f?.player ? picked.lang : player ? langOfPhone(player) : 'en';

  // Chrome only passes on a phone's sound while something plays it. It plays without a sound.
  useEffect(() => {
    if (!sound) return;
    const audio = new Audio();
    audio.muted = true;
    audio.srcObject = sound;
    audio.play()?.catch(() => {});
    return () => {
      audio.srcObject = null;
    };
  }, [sound]);

  // This computer's own microphone, until Fast Money is over.
  const listenHere = useCallback(async (on) => {
    setProblem(null);
    if (!on) return setOwnSound(null);
    try {
      setOwnSound(await navigator.mediaDevices.getUserMedia({ audio: MIC_SOUND }));
    } catch {
      setProblem('Chrome can’t use a microphone here. Allow it next to the address bar, or use the host’s phone.');
    }
  }, []);
  useEffect(() => () => ownSound?.getTracks().forEach((t) => t.stop()), [ownSound]);
  const over = !f || f.step === 'done';
  useEffect(() => {
    if (over) setOwnSound(null);
  }, [over]);

  // A test before the clock starts: it shows what it hears, and stops soon after it has heard something.
  const test = useCallback(() => {
    setHeard('');
    setProblem(null);
    setTesting(true);
  }, []);
  useEffect(test, [track, f?.player, test]);
  const ready = f?.step === 'ready';
  useEffect(() => {
    if (!track || !ready || !testing) return;
    let enough = setTimeout(() => setTesting(false), TEST_MS);
    const ear = listen(track, lang, {
      onWords: (words) => {
        setHeard(words);
        setProblem(null);
        clearTimeout(enough);
        enough = setTimeout(() => setTesting(false), 3000);
      },
      onProblem: setProblem,
    });
    return () => {
      clearTimeout(enough);
      ear.drop();
    };
  }, [track, ready, testing, lang]);

  // The real thing: one listener per question, and per try when they have to say something else.
  const send = useRef(dispatch);
  send.current = dispatch;
  const i = f?.idx;
  const tries = f?.answers[f.player][i].tries ?? 0;
  const asking = f?.step === 'answering' ? `${f.player}.${i}.${tries}` : null;
  useEffect(() => {
    if (!track || !asking) return;
    const q = f.questions[i];
    const question = lang === 'es' ? q.es ?? q.question : q.question;
    const to = { type: 'fastHeard', player: f.player, i, tries };
    const ear = listen(track, lang, {
      onWords: (words) => {
        setProblem(null);
        send.current({ ...to, text: answerIn(words, question) });
      },
      onProblem: setProblem,
    });
    return ear.stop;
  }, [track, asking, lang]); // eslint-disable-line react-hooks/exhaustive-deps

  return {
    able,
    source: !track ? null : phoneSound ? 'phone' : 'here',
    lang,
    heard,
    testing: Boolean(track && ready && testing),
    problem,
    listenHere,
    test,
    setLang: (l) => setPicked({ player: f?.player, lang: l === 'es' ? 'es' : 'en' }),
  };
}
