# Who Wants to Be a Millionaire

Climb the money ladder with lifelines, Fastest Finger and the hot seat.

**Open it:** `/?game=millionaire`

Shared setup (running the site, Netlify, the Google Sheet, phones) is in the [main README](../../README.md).

**On a phone, without a TV:** `/?game=millionaire&play=phone`, or **▶ Play on this phone** on the home screen. Straight into the hot seat, with any question set and all three lifelines (the studio audience votes, and the AI friend answers the phone).

Players are people (or teams); each phone that joins with a name becomes a player.

## How a game plays

1. **Who's next?** Start a **Fastest Finger First** round (Space): everyone taps 4 answers into the right order on their phone, and the
   fastest correct order takes the hot seat. Or just click a player to put them in the hot seat (no phones needed).
2. **The hot seat:** the contestant taps their answer on their phone and presses **Final answer** (or you pick it: A–D or click it,
   then Enter). Nothing is revealed until you press Reveal (Enter, or the host remote), so take your time. Enter again for the next question.
   Lifelines and walking away are only on the TV and the host remote, not the contestant's phone.
   Miss and they drop to the last safe haven. They can walk away with what they've banked any time before a final answer.
3. **Lifelines**, once each per turn: **50:50** (F), **Ask the Audience** (V: everyone else votes on their phone, V again shows the chart;
   with no votes a pretend studio audience answers: usually right, and when it's wrong the vote is split, never one-sided), **Phone a Friend** (P: a 30-second clock while they ask someone in the room;
   no one to ask? I calls the 🤖 AI friend, who's usually right, more so on easy questions, and never sure when it's wrong).
4. When a turn ends, their winnings go on their total and it's the next player's turn. 🏁 End the game shows the leaderboard.

**Teams:** on the setup screen, pick **👥 Teams**, name the teams, and put each phone on a team (tap → Team, or
🔀 Shuffle). Phones left off a team pick one on their phone when the game starts. When a team is in the hot seat, anyone
on that team's phones can pick and lock in the answer. In Fastest Finger the team's fastest correct phone counts, and in
Ask the Audience every phone on the other teams gets a vote.

**Options on the setup screen:** the **Classic** ladder (15 questions, $100 to $1,000,000, safe at $1,000 and $32,000) or **Quick**
(10 questions, safe at $5,000 and $50,000), and a question set for each player or team: **Adults**, **Kids**, **Toddlers**, **Español** or **Bible**.
Everyone plays Fastest Finger together, each phone with a question from its own set, and the hot seat asks from the set of whoever is in it. You can change a set between turns too.

**Testing the end screens:** `/?game=millionaire&demo=winner` jumps to the end-of-game leaderboard and celebration, and
`/?game=millionaire&demo=million` opens the $1,000,000 question with the right answer locked in (press Enter to reveal).
Demo games are never saved, so they don't touch a real game in progress.

Host keys: `A–D` pick · `Enter` final answer → reveal → next · `F` 50:50 · `V` audience · `P` phone a friend · `W` walk away · `Space` Fastest Finger · `U` undo.

**Host remote:** in the 📱 Phones panel, open "Host remote" and scan it with the host's phone (`/?room=CODE&host=millionaire`).
It shows the right answer (✓) and has every button: pick their answer, final answer, reveal, lifelines, walk away, Fastest Finger and who plays next.
"🛟 Admin: give a lifeline back" undoes a used lifeline.

**Questions:** 150 regular questions (10 per level), 75 for kids (5 per level), 60 for toddlers, 45 in Spanish and 45 from the Bible are built in, plus Fastest Finger questions for each set
(`questions.json`), getting harder from $100 to the million. Answers are shuffled each time and played questions are remembered on that computer, so new ones come first.
To use your own, add a tab named **Millionaire** to the Google Sheet. `sheet-starter.csv` shows the format:

| Question | A | B | C | D | Correct | Level | Set |
|---|---|---|---|---|---|---|---|

**Correct** is the letter (or the answer's text); the answers are shuffled when played, so any letter is fine. **Level** is 1 (easiest) to 15 (hardest), or `FF` for a Fastest Finger question with its
4 items in A–D in the right order (the game shuffles them). **Set** is blank for regular questions, or `Kids`, `Toddler`, `Spanish` or `Bible`. Anything the tab doesn't have
(say, no Kids or FF rows) comes from the built-in questions.

For players whose phone is in Spanish (🌐), add **Question (Spanish)** and **A (Spanish)** to **D (Spanish)**, in the same order as A–D. The TV doesn't use them. An empty cell uses the built-in
translation (`es.json`), otherwise the English. Players on the `Spanish` set get the whole phone in Spanish without turning anything on.

**Sounds:** each one has a built-in version, except the music. To use your own files, put them in `public/sounds/millionaire/` and fill in the names in
`config.json` -> `"sounds"`, e.g. `"correct": "/sounds/millionaire/millionaire-correct.mp3"`. Empty names use the built-in sound.
Music that loops: `intro` (setup and between players), `think` (while a question is up), `thinkHard` (questions at level 11+; falls back to `think`), `thinkMillion` (the million-dollar question),
`fastestFingerMusic` (while phones answer Fastest Finger). One-shots: `letsPlay` (each new question), `finalAnswer` (plays until the reveal),
`correct`, `wrong`, `million`, `walkAway`, `fifty` (50:50), `askAudience` (plays while the audience votes and stops when you show the results), `fastestFinger` (Fastest Finger starts), `fastestFingerWin`, `winner` (the end-of-game winner screen),
`phoneAFriend` (plays during the Phone a Friend clock and stops when it ends), `phoneClock` (ticks in the last 10 seconds when there's no `phoneAFriend` file).
`finalAnswer`, `askAudience` and `phoneAFriend` start over if the song is shorter than the wait.
Only one sound file plays at a time: a new sound cuts off the last one, and the looping music waits for it to finish.

## Files in this folder

| File | What it is |
| --- | --- |
| `MillionaireApp.jsx` | the TV screens |
| `Phone.jsx` | the players' phones |
| `Remote.jsx` | the host remote (the host's phone) |
| `game.js` | the rules (no screens) |
| `content.js` | loads the questions and picks them by level and set |
| `sounds.js` | built-in sounds and playing your own files |
| `millionaire.css` | styles |
| `config.json` | settings and sounds |
| `es.json` | the questions of the other sets in Spanish, for phones in Spanish |
| `questions.json` | the built-in questions for every set |
| `sheet-starter.csv` | the built-in content, ready to import into the Google Sheet |

Sound files go in `public/sounds/millionaire/` and are listed in `config.json` under `"sounds"`. An empty name (`""`) uses the built-in sound.
