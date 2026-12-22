Put your own Word Ladder sounds (mp3) in this folder, then add them to games/ladder/config.json
under "sounds", e.g. "step": "/sounds/ladder/step.mp3".

Names you can use:
  roundStart, step, wrong, pass, hint, back, tick, timeUp, roundWin, noWinner, winner
  intro (music on the start screens), think (music while playing)

games/ladder/README.md says when each one plays. Anything left empty uses the built-in sound.
To play part of a file, add #t=START,END in seconds: "/sounds/ladder/effects.mp3#t=1.5,2.2"
