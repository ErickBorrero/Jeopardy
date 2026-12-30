Optional custom sound files go here (mp3 / wav / ogg), one folder per game:
  jeopardy/     -> listed in games/jeopardy/config.json
  feud/         -> listed in games/feud/config.json
  millionaire/  -> listed in games/millionaire/config.json
  chain/        -> listed in games/chain/config.json
  wavelength/, codenames/, labyrinth/, wallflowers/, prophunt/, night/, bingo/ -> listed in games/<game>/config.json (names in each folder's README.txt)
  home/         -> the prize wheel on the home screen, listed in shared/config.json (names in its README.txt)

The game ships with built-in synthesized sounds, so this folder can stay empty.
To override a sound, drop a file here and point to it in games/jeopardy/config.json, e.g.

  "sounds": { "correct": "/sounds/jeopardy/correct.mp3" }

Jeopardy sound names: intro, select, dailyDouble, correct, wrong, timeUp, think
Shared by several games (in shared/config.json): fanfare, buzz, pop

"buzz" plays when a phone buzzes in. "pop" is the fireworks on the winner screen.

Family Feud has its own list in games/feud/config.json -> "sounds":
  intro, buzz, ding, strike, roundWin, youSaid, duplicate, tick, timeUp, fanfare

"intro" loops on the team setup screen until the game starts.

Who Wants to Be a Millionaire has its own list in games/millionaire/config.json -> "sounds":
  intro, think, thinkHard, fastestFingerMusic (looping music; silent without a file),
  letsPlay, finalAnswer, correct, wrong, million, walkAway, fifty, askAudience,
  fastestFinger, fastestFingerWin, phoneAFriend, phoneClock
Leave a name empty ("") to use the built-in sound.
One file can hold several sounds: add #t=START,END (seconds) to play only that part, e.g.
  "correct": "/sounds/chain/sound-effects.mp3#t=0.30,0.95"

"think" is the music played while teams are answering a clue (and in Final Jeopardy).
It loops until the clue ends, e.g. "think": "/sounds/jeopardy/think.mp3"

Chain Reaction has its own list in games/chain/config.json -> "sounds" (files go in sounds/chain/):
  intro (theme song, plays once on round 1's start screen), think (loops during a round); both silent without a file,
  roundStart, correct, wrong, hint, finish (a team finishes its chain), timeUp, tick (last 10 seconds),
  roundWin, bonusWin, winner (the winner screen plays the round music + the crowd cheer and fireworks
  from shared/config.json; "winner" is only used when there's no round music)
Leave a name empty ("") to use the built-in sound.
One file can hold several sounds: add #t=START,END (seconds) to play only that part, e.g.
  "correct": "/sounds/chain/sound-effects.mp3#t=0.30,0.95"
