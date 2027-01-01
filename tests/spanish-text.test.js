// Nothing is missing its Spanish: every built-in question, answer, card and phone button.
import { describe, expect, it } from 'vitest';
import { PHONE_TEXT } from '../shared/phones/spanish.jsx';
import { TEXT as MILLIONAIRE } from '../games/millionaire/Phone.jsx';
import { TEXT as CODENAMES } from '../games/codenames/Phone.jsx';
import { CLUE_TEXT } from '../games/codenames/parts.jsx';
import feud from '../games/feud/questions.json';
import feudKids from '../games/feud/kids.json';
import millionaire from '../games/millionaire/questions.json';
import millionaireEs from '../games/millionaire/es.json';
import cards from '../games/codenames/cards.json';
import cardsEs from '../games/codenames/es.json';
import final from '../games/jeopardy/final.json';
import jeopardyKids from '../games/jeopardy/kids.json';

const boards = import.meta.glob('../games/jeopardy/categories/[0-9]*.json', { eager: true, import: 'default' });
const say = (v) => (typeof v === 'function' ? v('X', 'X') : typeof v === 'object' && v ? Object.values(v).join(' ') : String(v));

describe('phone buttons and messages', () => {
  for (const [name, text] of Object.entries({ shared: PHONE_TEXT, Millionaire: MILLIONAIRE, Codenames: CODENAMES, 'Codenames clue': CLUE_TEXT })) {
    it(`${name}: everything is in both languages`, () => {
      expect(Object.keys(text.es).sort()).toEqual(Object.keys(text.en).sort());
      const same = Object.keys(text.en).filter((k) => /[a-z]{3}/i.test(say(text.en[k])) && say(text.en[k]) === say(text.es[k]) && k !== 'pts');
      expect(same, 'these are still in English').toEqual([]);
      for (const l of ['en', 'es']) for (const [k, v] of Object.entries(text[l])) expect(say(v), `${l}.${k}`).not.toMatch(/\{t\.|undefined|\$\{/);
    });
  }
});

describe('built-in questions', () => {
  it('Jeopardy', () => {
    const missing = [...Object.values(boards), ...jeopardyKids.categories].flatMap((b) => [b.nameEs ? null : b.name, ...b.clues.map((c) => (c.es?.clue && c.es?.answer ? null : c.clue))]);
    const finals = [final, ...jeopardyKids.finals].map((f) => (f.es?.clue && f.es?.answer && f.es?.category ? null : f.clue));
    expect([...missing, ...finals].filter(Boolean)).toEqual([]);
  });
  it('Family Feud', () => {
    expect([feud, feudKids].flatMap((f) => [...f.rounds, ...f.fastMoney]).filter((q) => !q.es || q.answers.some((a) => !a.es)).map((q) => q.question)).toEqual([]);
  });
  it('Millionaire, with four different answers in Spanish too', () => {
    const all = [];
    for (const set of ['standard', 'kids', 'toddler', 'bible']) all.push(...Object.values(millionaire[set]).flat(), ...(millionaire.fastest[set] ?? []));
    expect(all.length).toBeGreaterThan(300);
    expect(all.filter(([q]) => !millionaireEs[q]).map(([q]) => q)).toEqual([]);
    const clash = all.filter(([q, ...a]) => new Set(a.map((x) => millionaireEs[q][1]?.[x] ?? x)).size !== a.length);
    expect(clash.map(([q]) => q), 'two answers became the same word').toEqual([]);
  });
  it('Codenames', () => {
    const words = ['standard', 'kids', 'pictures'].flatMap((s) => cards[s].map((c) => (Array.isArray(c) ? c[1] : c).trim()));
    expect(words.filter((w) => !cardsEs[w])).toEqual([]);
  });
});
