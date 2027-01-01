// What Fast Money on the TV and on the host's phone both need. (The phone doesn't load the rules or the questions.)
import { findAnswer } from '../../shared/match.js';

// Which survey answer did they give, in English or in Spanish? Its place on the list, or -1: it isn't on the board.
export function surveyMatch(text, answers) {
  const i = findAnswer(text, [...answers.map((a) => a.text), ...answers.map((a) => a.es ?? '')]);
  return i < 0 ? i : i % answers.length;
}

// The reveal. Of one player's answers ({ shown, points } each): the one that's up and still waits for its points, or -1...
export const waiting = (list) => list.findIndex((a) => a.shown && a.points == null);
// ...and the one it's at: that one, otherwise the next from the top. -1: they're all done.
export function revealAt(list) {
  const up = waiting(list);
  return up < 0 ? list.findIndex((a) => a.points == null) : up;
}

// Filling in the five answers: Enter goes on to the next box. Only in the last one does it send them in.
export function enterGoesOn(e) {
  if (e.key !== 'Enter' || e.target.tagName !== 'INPUT') return;
  const boxes = [...e.currentTarget.querySelectorAll('input')];
  const next = boxes[boxes.indexOf(e.target) + 1];
  if (!next) return;
  e.preventDefault();
  next.focus();
}
