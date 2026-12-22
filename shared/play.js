// Playing right on a phone, without a TV: /?game=<name>&play=phone. The menu's "Play on this phone"
// buttons open it. The whole game runs in this one browser, so nothing here connects to other phones.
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
