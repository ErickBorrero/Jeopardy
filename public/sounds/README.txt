Optional custom sound files go here (mp3 / wav / ogg).

The game ships with built-in synthesized sounds, so this folder can stay empty.
To override a sound, drop a file here and point to it in game/config.json, e.g.

  "sounds": { "correct": "/sounds/correct.mp3" }

Sound names: intro, select, dailyDouble, correct, wrong, timeUp, think, fanfare, buzz, pop

"buzz" plays when a phone buzzes in. "pop" is the fireworks on the winner screen.

Family Feud has its own list in game/feud/config.json -> "sounds":
  intro, buzz, ding, strike, roundWin, youSaid, duplicate, tick, timeUp, fanfare

"intro" loops on the team setup screen until the game starts.

Who Wants to Be a Millionaire has its own list in game/millionaire/config.json -> "sounds":
  intro, think, thinkHard (looping music; silent without a file),
  letsPlay, finalAnswer, correct, wrong, million, walkAway, lifeline,
  fastestFinger, fastestFingerWin, phoneClock
Leave a name empty ("") to use the built-in sound.

"think" is the music played while teams are answering a clue (and in Final Jeopardy).
It loops until the clue ends, e.g. "think": "/sounds/think.mp3"
