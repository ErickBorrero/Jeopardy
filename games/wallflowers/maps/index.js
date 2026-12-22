// Every place you can hide in. To add one: make a file next to house.js that returns the same kind
// of map, and list it here.
import house from './house.js';

export const MAPS = { house: { name: 'The big house', make: house } };

const made = {};
export const getMap = (id) => (made[id] ??= (MAPS[id] ?? MAPS.house).make());
