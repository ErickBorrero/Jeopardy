// A game's sounds and music, from the slots in its config.json:
//   sounds       { slot: file }. A file can be part of one ("/a.mp3#t=1.5,2.25"), and a slot can have a list of them,
//                which take turns. An empty slot plays the built-in sound.
//   musicVolume  { slot: 0 to 1 }, and soundVolume the same for the sounds that aren't music
// The small sounds are loaded ahead of time, so a laser is heard the moment it's fired.
// Wallflowers and Prop Hunt use it. (The older games have their own.)
import { getCtx, isMuted } from './sounds.js';

// "/file.mp3#t=1.5,2.25" → { url: '/file.mp3', start: 1.5, end: 2.25 }; no #t → the whole file.
function parseSound(spec) {
  const [url, frag = ''] = String(spec).split('#');
  const m = /(?:^|&)t=([\d.]*)(?:,([\d.]+))?/.exec(frag);
  const start = m && m[1] ? Number(m[1]) : 0;
  const end = m && m[2] ? Number(m[2]) : null;
  return { url, start, end: end != null && end > start ? end : null };
}
const files = (spec) => [spec].flat().filter(Boolean).map(parseSound);

// A whole file, ready to be played at once.
async function load(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  // (One that's offline may be made before anybody has tapped the screen.)
  return new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(2, 1, 44100).decodeAudioData(await res.arrayBuffer());
}

// synth: { slot: (opt) => play the built-in sound }. over: slots that the music steps back for, and for how many ms.
export function soundbox(config, synth, { over = {} } = {}) {
  const turns = {}; // for each slot, which of its files is next
  const next = (name, list) => {
    turns[name] = ((turns[name] ?? -1) + 1) % list.length;
    return list[turns[name]];
  };

  const loaded = {}; // file → the sound, or null while it isn't there
  Object.keys(synth)
    .flatMap((name) => files(config.sounds?.[name]))
    .forEach(({ url }) => {
      if (url in loaded) return;
      loaded[url] = null;
      load(url).then(
        (sound) => (loaded[url] = sound),
        () => {} // then it's played the slow way
      );
    });
  const until = {}; // for each slot, when the sound that's on is over

  function playLoaded(name, sound, { start, end }, { volume, pan, voice }) {
    const c = getCtx();
    const src = c.createBufferSource();
    src.buffer = sound;
    // Everybody whistles a little higher or lower than the others.
    const rate = voice == null ? 1 : 2 ** ((((voice * 5) % 12) - 5.5) / 24);
    src.playbackRate.value = rate;
    const long = (end ?? sound.duration) - start;
    // (Not with an <audio>'s volume: an iPhone doesn't let a page change that, and far away has to be quiet.)
    const g = c.createGain();
    g.gain.value = volume;
    let out = src.connect(g);
    if (pan != null && c.createStereoPanner) {
      const p = c.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, pan));
      out = out.connect(p);
    }
    out.connect(c.destination);
    src.start(0, start, long);
    until[name] = performance.now() + (long / rate) * 1000;
    // Nobody has tapped the screen yet? Then it can't be heard, and by the time somebody does, it's too late for it.
    setTimeout(() => c.state === 'suspended' && src.stop(), 1000);
  }

  // opt: { volume, pan (-1 left to 1 right), voice (whose it is) }
  function play(name, opt = {}) {
    if (isMuted()) return;
    if (over[name]) dip(over[name]);
    const list = files(config.sounds?.[name]);
    if (!list.length) {
      try {
        synth[name]?.(opt);
      } catch {
        /* no sound on this device */
      }
      return;
    }
    const part = next(name, list);
    const { url, start, end } = part;
    const volume = Math.max(0, Math.min(1, (opt.volume ?? 1) * (config.soundVolume?.[name] ?? 1)));
    if (loaded[url]) {
      playLoaded(name, loaded[url], part, { ...opt, volume });
      return;
    }
    const audio = new Audio(url);
    if (start) audio.addEventListener('loadedmetadata', () => (audio.currentTime = start), { once: true });
    if (end != null) audio.addEventListener('playing', () => setTimeout(() => audio.pause(), Math.max(0, (end - audio.currentTime) * 1000)));
    audio.volume = volume;
    if (opt.pan != null) {
      try {
        const c = getCtx();
        const p = c.createStereoPanner();
        p.pan.value = Math.max(-1, Math.min(1, opt.pan));
        c.createMediaElementSource(audio).connect(p).connect(c.destination);
      } catch {
        /* plays without a side */
      }
    }
    audio.play().catch(() => synth[name]?.(opt));
  }

  // Phones may only make noise after a tap: call this from one.
  const wakeSound = () => {
    try {
      getCtx();
    } catch {
      /* no sound on this device */
    }
  };

  // ---------------------------------------------------------------- music

  const volumeOf = (name) => Math.min(1, Math.max(0, config.musicVolume?.[name] ?? 1));

  // One player for all the music. Phones only let music start from a tap, but a player that has been started that way may
  // go on to the next song by itself.
  let player = null;
  let on = {}; // what to do when the player says that something happened
  function getPlayer() {
    if (!player) {
      player = new Audio();
      ['loadedmetadata', 'timeupdate', 'ended', 'error'].forEach((e) => player.addEventListener(e, () => on[e]?.()));
    }
    return player;
  }

  let song = null; // the last one that was on. at: how far in it was stopped (null: play it from the top)
  const upNext = {}; // for each slot, which song of its list is next

  // Music from files, over and over (or once). Returns a stop function. Does nothing without a file.
  // when: which round it's for. Every round starts with the next song of the list, from the top. Asked again for the same
  // round, because the sound was off for a bit or the phone was put away, it carries on where it was.
  // wait: how many ms to hold back a new song, so the sound that starts a round isn't played over. after: slots with a
  // sound that may take longer than that. The song waits until it's over (but not forever).
  // lead: a slot with a sound that's played right before the song, by the same player. So wherever the song is heard, that
  // sound is too: also after a tap on a page that wasn't allowed to make noise yet, and on an iPhone that's set to silent.
  function loop(name, when = '', { wait = 0, after = [], once = false, lead } = {}) {
    const list = files(config.sounds?.[name]);
    if (!list.length || isMuted()) return () => {};
    const again = song?.name === name && song.when === when;
    if (!again) song = { name, when, i: (upNext[name] ?? 0) % list.length, at: null, over: false, lead: files(config.sounds?.[lead])[0], leadVolume: config.soundVolume?.[lead] ?? 1 };
    const mine = song;
    if (mine.over) return () => {};

    const part = () => mine.lead ?? list[mine.i];
    const audio = getPlayer();
    let begun = false;
    let stopped = false;
    // Browsers block sound until somebody clicks, taps or types: try again then.
    const events = ['pointerdown', 'touchend', 'keydown'];
    const detach = () => events.forEach((e) => window.removeEventListener(e, retry));
    const retry = () => !stopped && audio.play().then(detach, () => {});
    const start = () => {
      begun = true;
      detach();
      audio.play().catch(() => !stopped && events.forEach((e) => window.addEventListener(e, retry)));
    };
    const begin = () => {
      const { url, start: from, end } = part();
      if (!mine.lead) upNext[name] = mine.i + 1;
      audio.src = url;
      audio.loop = !mine.lead && !once && list.length === 1 && !from && end == null; // the smoothest way around
      setVolume();
      start();
    };
    const finished = () => {
      mine.at = null;
      if (mine.lead) {
        mine.lead = null;
        begin();
      } else if (once) {
        mine.over = true;
        audio.pause();
      } else if (list.length === 1) {
        audio.currentTime = list[0].start;
        start();
      } else {
        mine.i = (mine.i + 1) % list.length;
        begin();
      }
    };
    on = {
      loadedmetadata: () => {
        const from = mine.at ?? part().start;
        if (from) audio.currentTime = from;
      },
      timeupdate: () => begun && part().end != null && audio.currentTime >= part().end && finished(),
      ended: () => begun && finished(),
      error: () => begun && mine.lead && finished(), // that file isn't there: then only the song
    };
    const rest = mine.lead ? 0 : Math.max(wait, ...after.map((slot) => Math.min(8000, (until[slot] ?? 0) - performance.now())));
    const timer = rest > 0 && !again ? setTimeout(begin, rest) : begin();
    return () => {
      stopped = true;
      clearTimeout(timer);
      detach();
      on = {};
      if (begun && audio.readyState) mine.at = audio.currentTime;
      audio.pause();
    };
  }

  // The music steps back for a moment. (Not on an iPhone: there a page can't change the volume.)
  let level = 1;
  let fading = null;
  let back = null;
  const setVolume = () => player && song && (player.volume = song.lead ? song.leadVolume : volumeOf(song.name) * level);
  function fade(to, steps) {
    clearInterval(fading);
    const step = (to - level) / steps;
    fading = setInterval(() => {
      level = Math.abs(to - level) <= Math.abs(step) * 1.01 ? to : level + step;
      setVolume();
      if (level === to) clearInterval(fading);
    }, 40);
  }
  function dip(long) {
    if (!player || player.paused) return;
    fade(0.3, 3);
    clearTimeout(back);
    back = setTimeout(() => fade(1, 10), long);
  }

  return { play, loop, volumeOf, wakeSound };
}
