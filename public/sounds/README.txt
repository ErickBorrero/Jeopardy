Optional custom sound files go here (mp3 / wav / ogg).

The game ships with built-in synthesized sounds, so this folder can stay empty.
To override a sound, drop a file here and point to it in game/config.json, e.g.

  "sounds": { "correct": "/sounds/correct.mp3" }

Sound names: intro, select, dailyDouble, correct, wrong, timeUp, think, fanfare

"intro" loops on the team setup screen until the game starts.

"think" is the music played while teams are answering a clue (and in Final Jeopardy).
It loops until the clue ends, e.g. "think": "/sounds/think.mp3"
