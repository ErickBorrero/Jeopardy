// What a player's phone says in Family Feud: whose turn it is, and whether it's theirs. (The screen itself is the
// big buzzer in shared/phones/PhoneEntry.jsx, and the words, in both languages, are in shared/phones/spanish.jsx.)
import { samePlayer } from '../../shared/match.js';

// Returns { look, label, sub } for the buzzer, plus here: tapping says "I'm up front", and mine: they have to do
// something now (the phone buzzes in their hand). null: the usual buzzer.
export function feudPhone(game, t) {
  if (game.extra?.onePhone) return teamsPhone(game, t);
  const { facing, turn, won, steal, players, player, step } = game.extra?.turns ?? {};
  const my = game.you;
  const isMe = (team, name) => team === my && samePlayer(name, game.me);
  const watch = (sub) => ({ look: 'wait', label: t.watchTv, sub });
  const go = (sub) => ({ look: 'won', label: t.yourTurn, sub, mine: true });

  if (game.phase === 'faceoffReady' && facing) {
    const { up, phone } = facing[my];
    if (isMe(my, up)) return phone === 'here' ? { look: 'won', label: t.youreReady, sub: t.opensWith } : { look: 'up', label: t.tapFront, sub: t.youreUp, here: true, mine: true };
    if (phone === 'team') return { look: 'up', label: t.faceoff, sub: up ? t.buzzFor(up) : t.anyone };
    return { look: 'wait', label: t.faceoff, sub: facing.map((f, i) => f.up ?? game.teams[i].name).join(' vs ') };
  }
  if (game.phase === 'faceoff' && facing) {
    const { up, phone } = facing[my];
    const { winner, winnerName } = game.buzz;
    const mayBuzz = phone === 'team' || isMe(my, up);
    if (won != null) return watch(t.wonFaceoff(game.teams[won].name));
    if (winner == null) return mayBuzz ? null : watch(t.facingOff(up));
    // The buzzer itself says "you're in" and "too slow".
    const answers = turn && isMe(turn.team, turn.name);
    if (isMe(winner, winnerName) && (answers || !turn)) return null;
    if (answers) return go(t.sayIt);
    if (winner !== my && mayBuzz) return null;
    return watch(turn && turn.team !== winner ? t.answering(turn.name) : t.buzzedIn(winnerName ? `${winnerName} (${game.teams[winner].name})` : game.teams[winner].name));
  }
  if (game.phase === 'fast') {
    // The first player got enough points alone, and the second one is still in the other room.
    if (player === 0 && step === 'done' && isMe(game.extra.turns.team, players?.[1])) return { look: 'won', label: t.comeBack, sub: t.fastWon, mine: true };
    if (isMe(game.extra.turns.team, players?.[player]) && step !== 'done') return step === 'ready' ? { look: 'up', label: t.yourTurn, sub: t.fastUp, mine: true } : step === 'answering' ? go(t.sayFast) : watch('');
    if (player === 0 && isMe(game.extra.turns.team, players?.[1])) return { look: 'up', label: t.youreNext, sub: t.fastNext, mine: true };
    return watch(t.fastNoBuzz);
  }
  if (game.phase !== 'feud') return null;
  if (turn) {
    if (isMe(turn.team, turn.name)) return go(t.sayIt);
    if (isMe(turn.team, turn.next)) return { look: 'up', label: t.youreNext, sub: t.answering(turn.name) };
    return watch(t.answering(turn.name));
  }
  if (steal != null) return steal === my ? { look: 'open', label: t.steal, sub: t.stealTalk, mine: true } : watch(t.theySteal(game.teams[steal].name));
  return watch(t.buzzOpens);
}

// One phone per team: it talks to the whole team, and says who's up when the TV knows their names.
function teamsPhone(game, t) {
  const { facing, turn, won, steal, players, player, step, team } = game.extra.turns ?? {};
  const my = game.you;
  const nameOf = (i) => game.teams[i].name;
  const watch = (sub) => ({ look: 'wait', label: t.watchTv, sub });
  const go = (sub) => ({ look: 'won', label: t.yourTurn, sub, mine: true });
  const say = (name) => (name ? t.sayItFor(name) : t.sayIt);

  if (game.phase === 'faceoffReady' && facing) {
    const { up, phone } = facing[my];
    return phone === 'here' ? { look: 'won', label: t.youreReady, sub: t.opensWith } : { look: 'up', label: t.tapFront, sub: t.bringPhone(up), here: true, mine: true };
  }
  if (game.phase === 'faceoff') {
    const { winner } = game.buzz;
    if (won != null) return watch(t.wonFaceoff(nameOf(won)));
    // The buzzer itself says "buzz" and "too slow".
    if (winner == null || !turn) return null;
    if (turn.team === my) return winner === my ? { ...go(say(turn.name)), label: t.in } : go(say(turn.name));
    return winner === my ? watch(t.answering(turn.name ?? nameOf(turn.team))) : null;
  }
  if (game.phase === 'fast') {
    if (team !== my) return watch(t.fastNoBuzz);
    const [first, second] = [0, 1].map((p) => players?.[p] ?? t.player(p + 1));
    if (step === 'ready') return { look: 'up', label: t.yourTurn, sub: player === 0 ? t.fastFirst(first, second) : t.fastSecond(second), mine: true };
    if (step === 'answering') return go(t.fastSay(player === 0 ? first : second));
    // The first player got enough points alone, and the second one is still in the other room.
    return step === 'done' && player === 0 ? { look: 'won', label: t.comeBack, sub: t.fastWonFor(second), mine: true } : watch('');
  }
  if (game.phase !== 'feud') return null;
  if (turn) return turn.team === my ? go([turn.name ? say(turn.name) : t.takeTurns, turn.next && t.nextIs(turn.next)].filter(Boolean).join(' ')) : watch(t.answering(turn.name ?? nameOf(turn.team)));
  if (steal != null) return steal === my ? { look: 'open', label: t.steal, sub: t.stealTalk, mine: true } : watch(t.theySteal(nameOf(steal)));
  return watch(t.buzzOpens);
}

// Fast Money on a phone in Spanish: can its player read the question? 'no' for the one waiting for their turn in the
// other room, and 'ask' when it could be them: the TV hasn't been told who's playing, or it's the team's only phone.
export function mayRead(game) {
  const { players, player, team } = game.extra?.turns ?? {};
  if (game.extra?.onePhone) return team === game.you ? 'ask' : 'yes';
  const isMe = (p) => team === game.you && samePlayer(players?.[p], game.me);
  if (isMe(player)) return 'yes';
  if (isMe(1 - player)) return 'no';
  return players?.[0] && players[1] ? 'yes' : 'ask';
}
