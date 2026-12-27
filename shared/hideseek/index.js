// Every place you can hide in. How to add one: README.md in this folder. In short, a file next to prison.js that returns the
// same kind of map, a line here, and a file in tests/places/.
import carnival from './carnival.js';
import castle from './castle.js';
import house from './house.js';
import museum from './museum.js';
import prison from './prison.js';
import school from './school.js';
import subway from './subway.js';
import town from './town.js';
import winter from './winter.js';
import zoo from './zoo.js';

export const MAPS = {
  house: { name: 'The big house', make: house },
  museum: { name: 'The art museum', make: museum },
  winter: { name: 'Winter wonderland', make: winter },
  prison: { name: 'The prison', make: prison },
  carnival: { name: 'The carnival', make: carnival },
  zoo: { name: 'The zoo', make: zoo },
  castle: { name: 'The castle', make: castle },
  school: { name: 'The school', make: school },
  subway: { name: 'The subway', make: subway },
  town: { name: 'The small town', make: town },
};

// The maps to vote on before a round: this many, at random, and never the one that was just played.
export function someMaps(many, last) {
  const left = Object.keys(MAPS).filter((id) => id !== last);
  return Array.from({ length: Math.min(many, left.length) }, () => left.splice(Math.floor(Math.random() * left.length), 1)[0]);
}
// Without a vote, on a phone by itself, it's the one that was picked at the start.
export const placeFor = (choice) => (MAPS[choice] ? choice : 'house');

const made = {};
export const getMap = (id) => (made[id] ??= (MAPS[id] ?? MAPS.house).make());
