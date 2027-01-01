// Bug of 2026-12-23: "Go to Fast Money" during a face-off crashed the TV.
import { afterEach, describe, expect, it } from 'vitest';
import FeudApp from '../games/feud/FeudApp.jsx';
import { loadFeud, pickQuestions, questions } from '../games/feud/content.js';
import { FAST_COUNT, reduce, startGame } from '../games/feud/game.js';
import { closeAll, show } from './play.jsx';

afterEach(closeAll);

const at = {
  'before the face-off': [],
  'during the face-off': [{ type: 'startFaceoff' }],
  'after a face-off answer': [{ type: 'startFaceoff' }, { type: 'reveal', i: 0 }],
  'while a team is playing': [{ type: 'startFaceoff' }, { type: 'play', team: 0 }],
  'during a steal': [{ type: 'startFaceoff' }, { type: 'play', team: 0 }, { type: 'strike' }, { type: 'strike' }, { type: 'strike' }],
};

describe('Family Feud: going to Fast Money early', () => {
  for (const [when, actions] of Object.entries(at)) {
    it(`${when} opens Fast Money`, async () => {
      await loadFeud();
      let g = startGame({ names: ['Reds', 'Blues'], target: 300, fastMoney: true, rounds: pickQuestions(questions.standard.rounds, 20), fast: pickQuestions(questions.standard.fastMoney, FAST_COUNT) });
      for (const a of actions) g = reduce(g, a);
      expect(g.phase).toBe('round');
      localStorage.setItem('feud-save-v1', JSON.stringify(g));
      const tv = show(<FeudApp />);
      await tv.tap('Go to Fast Money');
      await tv.see('Start the clock');
    });
  }
});
