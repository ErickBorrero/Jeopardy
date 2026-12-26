// Every place you can hide in. To add one: make a file next to house.js that returns the same kind
// of map, and list it here.
import house from './house.js';
import museum from './museum.js';

export const MAPS = { house: { name: 'The big house', make: house }, museum: { name: 'The art museum', make: museum } };

// Which map this round is in. 'switch' in setup: a different one every round.
export function placeFor(choice, last) {
  const all = Object.keys(MAPS);
  if (choice !== 'switch') return MAPS[choice] ? choice : 'house';
  return last ? all[(all.indexOf(last) + 1) % all.length] : all[Math.floor(Math.random() * all.length)];
}

const made = {};
export const getMap = (id) => (made[id] ??= (MAPS[id] ?? MAPS.house).make());
