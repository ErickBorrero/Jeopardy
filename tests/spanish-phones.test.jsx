// Spanish on one player's phone (2026-12-23). The Spanish phone follows along in Spanish, the English one stays
// in English, and no phone is ever sent an answer before the TV shows it.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { closeAll, allSpanish, key, nobodyHeard, phone, phonesOn, show, until, wait } from './play.jsx';
import JeopardyApp from '../games/jeopardy/JeopardyApp.jsx';
import { categories, finalClue, loadContent } from '../games/jeopardy/content.js';
import FeudApp from '../games/feud/FeudApp.jsx';
import { loadFeud } from '../games/feud/content.js';
import MillionaireApp from '../games/millionaire/MillionaireApp.jsx';
import { loadMillionaire } from '../games/millionaire/content.js';
import millionaireEs from '../games/millionaire/es.json';
import CodenamesApp from '../games/codenames/CodenamesApp.jsx';
import { loadWords } from '../games/codenames/content.js';

const saved = (k) => JSON.parse(localStorage.getItem(k));
beforeEach(phonesOn);
afterEach(closeAll);

// Answer by answer: what the English phone shows at A, the Spanish phone shows at A in Spanish.
const inSpanish = (question, answers) => answers.map((a) => millionaireEs[question][1]?.[a] ?? a);
const onButtons = (p, answers) =>
  until(`the answers in this order: ${answers.join(' | ')}`, () => {
    const b = [...p.box.querySelectorAll('.mil-phone-answers button')].map((x) => x.textContent);
    return b.length === answers.length && b.every((x, i) => x.includes(answers[i]));
  });

describe('Spanish on a phone', () => {
  it('Jeopardy: categories, clue, answer, Final', async () => {
    await loadContent();
    const tv = show(<JeopardyApp />);
    await tv.tap('Click to start');
    const abuela = await phone('Abuela', { es: true });
    const sam = await phone('Sam');
    await tv.tap('Start game');
    await abuela.see('Categorías');
    allSpanish(abuela, categories.map((c) => c.name));

    // Not a Daily Double: those are never in the first row.
    const { es, answer } = categories[0].clues[0];
    await tv.tap('.cell.value');
    await abuela.see(es.clue);
    allSpanish(abuela);
    expect(sam.text()).not.toContain(es.clue);
    nobodyHeard(es.answer, 'Jeopardy clue');
    nobodyHeard(answer, 'Jeopardy clue');
    await tv.tap('Reveal answer');
    await abuela.see(es.answer);

    await tv.tap('Back to board');
    await tv.tap('Go to Final');
    await abuela.see(finalClue.es.category);
    allSpanish(abuela, ['FINAL', 'JEOPARDY']);
    nobodyHeard(finalClue.es.clue, 'Final Jeopardy, before the wagers');
    await tv.tap('Reveal clue');
    await abuela.see(finalClue.es.clue);
    nobodyHeard(finalClue.es.answer, 'Final Jeopardy');
    expect(sam.text()).not.toContain(finalClue.es.clue);
  });

  it('Family Feud: question, answers on the board, Fast Money', async () => {
    await loadFeud();
    const tv = show(<FeudApp />);
    const abuela = await phone('Abuela', { es: true });
    const sam = await phone('Sam');
    await tv.see('Sam');
    await tv.tap(/^Start/);
    await until('the game', () => saved('feud-save-v1'));
    // Neither phone is on a team yet, so they pick one.
    for (const [p, i] of [[abuela, 0], [sam, 1]]) (await until('the teams to pick from', () => p.box.querySelectorAll('.phone-team')[i])).click();
    for (const p of [abuela, sam]) await until('the team on the phone', () => p.box.querySelector('.phone-head'));
    const { q } = saved('feud-save-v1');
    nobodyHeard(q.es, 'Feud, before the face-off');
    await key(' ');
    await abuela.see(q.es);
    allSpanish(abuela, ['Team 1']);
    q.answers.forEach((a) => nobodyHeard({ text: a.es }, 'Feud answer'));
    await key('1');
    await abuela.see(q.answers[0].es);
    expect(sam.text()).not.toContain(q.es);
    await tv.tap('Go to Fast Money');
    // The TV hasn't been told who's playing, so it could be the other player's phone: it asks first.
    await tv.type('.fm-player select', '');
    await tv.tap('Start the clock');
    const first = saved('feud-save-v1').fast.questions[0];
    await abuela.see('Soy yo');
    expect(abuela.text(), 'the other Fast Money player could read the question').not.toContain(first.es);
    await abuela.tap('Soy yo');
    await abuela.see(first.es);
    allSpanish(abuela, ['Team 1']);
  });

  it('Family Feud, Fast Money: only the player who answers reads along, not the one waiting in the other room', async () => {
    await loadFeud();
    const tv = show(<FeudApp />);
    const phones = [];
    for (const n of ['Abuela', 'Tía', 'Abuelo', 'Sam']) phones.push(await phone(n, { es: n !== 'Sam' }));
    const [abuela, tia, abuelo, sam] = phones;
    await tv.see('Sam');
    await tv.tap(/^Start/);
    for (const p of [abuela, tia, abuelo, sam]) {
      (await until('the teams to pick from', () => p.box.querySelectorAll('.phone-team')[p === abuelo ? 1 : 0])).click();
      await until('the team on the phone', () => p.box.querySelector('.phone-head'));
    }
    const read = async (player, other) => {
      const { questions, idx } = saved('feud-save-v1').fast;
      await tv.tap('Start the clock');
      await player.see(questions[idx].es);
      await player.see('¡Di lo primero');
      await abuelo.see(questions[idx].es); // in the room, looking at the TV
      await wait(30);
      expect(other.text(), 'the other Fast Money player could read the question').not.toContain(questions[idx].es);
      expect(other.text(), 'or ask for it').not.toContain('Soy yo');
      for (const p of [player, other, abuelo]) allSpanish(p, ['Team 1', 'Team 2']);
      expect(sam.text()).not.toContain(questions[idx].es);
    };
    await tv.tap('Go to Fast Money');
    await abuela.see('pasa al frente');
    await tia.see('sal del cuarto');
    for (const p of [abuela, tia]) allSpanish(p, ['Team 1']);
    await read(abuela, tia);
    // The other way around.
    await tv.tap('Undo');
    await tv.type('.fm-player select', 'Tía');
    await tia.see('pasa al frente');
    await read(tia, abuela);
  });

  it('Millionaire: Fastest Finger, hot seat, audience vote', async () => {
    await loadMillionaire();
    const tv = show(<MillionaireApp />);
    const abuela = await phone('Abuela', { es: true });
    const tio = await phone('Tío');
    await tv.see('Tío');
    await tv.tap('Start the game');
    await abuela.see('¿Quién sigue en la silla caliente?');
    allSpanish(abuela);
    const answer = (p, i) => until('the answers', () => p.box.querySelectorAll('.mil-phone-answers button')[i]);

    await key(' ');
    await answer(abuela, 0);
    const q = saved('millionaire-save-v1').ff.qs.standard;
    await abuela.see(q.es.prompt);
    await onButtons(abuela, inSpanish(q.prompt, q.items));
    for (const x of [q.prompt, ...q.items]) await tio.see(x);
    allSpanish(abuela);
    const tapIn = async (p, order) => {
      for (const i of order) {
        (await answer(p, i)).dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
        await wait(20);
      }
    };
    await tapIn(abuela, q.order);
    await abuela.see('¡Listo!');
    allSpanish(abuela);
    await tapIn(tio, [...q.order].reverse());
    for (let i = 0; i < 7 && saved('millionaire-save-v1').phase !== 'hot'; i++) {
      await key(' ');
      await wait(120);
    }
    const g = saved('millionaire-save-v1');
    expect(g.phase).toBe('hot');
    expect(g.players[g.hot.player].name, 'tapped the Spanish items in the right order, so Abuela wins').toBe('Abuela');
    await abuela.see(g.hot.q.es.question);
    await onButtons(abuela, inSpanish(g.hot.q.question, g.hot.q.answers));
    for (const x of [g.hot.q.question, ...g.hot.q.answers]) await tio.see(x);
    allSpanish(abuela);

    // Tío switches to Spanish on his own phone, then the audience votes: every vote screen is translated.
    await tio.tap('Español');
    await key('v');
    await tio.see('Pregunta al público');
    allSpanish(tio);
    allSpanish(abuela);
    (await answer(tio, 0)).click();
    await tio.see('Voto enviado');
    allSpanish(tio);
  });

  it('Codenames: the same cards in the same places', async () => {
    await loadWords();
    const tv = show(<CodenamesApp />);
    const phones = {};
    for (const n of ['Abuela', 'Sam', 'Dad', 'Mom']) phones[n] = await phone(n, { es: n === 'Abuela' });
    await tv.see('Mom');
    await tv.tap('Next: how to play');
    for (let i = 0; i < 6 && saved('codenames-save-v1')?.phase !== 'clue'; i++) {
      await key('Enter');
      await wait(60);
    }
    const { board, key: secret } = saved('codenames-save-v1');
    const words = (p) => [...p.box.querySelectorAll('.cn-word')].map((w) => w.textContent);
    await until('the board', () => words(phones.Abuela).length === 25);
    expect(words(phones.Abuela)).toEqual(board.map((c) => c.es));
    expect(words(phones.Sam)).toEqual(board.map((c) => c.word));
    allSpanish(phones.Abuela, board.flatMap((c) => [c.word, c.es]));
    expect(secret.length).toBe(25);
  });
});
