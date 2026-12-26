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

// Which map this round is in. 'switch' in setup: a different one every round.
export function placeFor(choice, last) {
  const all = Object.keys(MAPS);
  if (choice !== 'switch') return MAPS[choice] ? choice : 'house';
  return last ? all[(all.indexOf(last) + 1) % all.length] : all[Math.floor(Math.random() * all.length)];
}

const made = {};
export const getMap = (id) => (made[id] ??= (MAPS[id] ?? MAPS.house).make());
