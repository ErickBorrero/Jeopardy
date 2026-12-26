// Playing right on a phone, without a TV: /?game=<name>&play=phone. The home screen's "Play on this
// phone" buttons open it. The whole game runs in this one browser, so nothing here connects to other phones.
import { useEffect, useState } from 'react';

export const HERE = new URLSearchParams(globalThis.location?.search ?? '').get('play') === 'phone';

// Phone games are saved apart from TV games, so neither one overwrites the other.
export const saveKey = (key) => (HERE ? `${key}-phone` : key);

// Has this browser seen this game's rules yet? (The first game opens on them; after that, ❓ does.)
export function firstTime(game) {
  const key = `${game}-rules-seen`;
  try {
    if (localStorage.getItem(key)) return false;
    localStorage.setItem(key, '1');
  } catch {
    return false;
  }
  return true;
}

// Is the phone put away (locked, or showing something else)? Music would go on playing in somebody's pocket. Never on a TV.
export function useAway() {
  const [away, setAway] = useState(false);
  useEffect(() => {
    if (!HERE) return undefined;
    const onChange = () => setAway(document.hidden);
    document.addEventListener('visibilitychange', onChange);
    return () => document.removeEventListener('visibilitychange', onChange);
  }, []);
  return away;
}

export function loadChoices(game, defaults) {
  try {
    return { ...defaults, ...JSON.parse(localStorage.getItem(`${game}-phone-choices`)) };
  } catch {
    return defaults;
  }
}
export function saveChoices(game, choices) {
  try {
    localStorage.setItem(`${game}-phone-choices`, JSON.stringify(choices));
  } catch {
    /* storage unavailable */
  }
}
