Put your own Word Ladder sounds (mp3) in this folder, then add them to games/ladder/config.json
under "sounds", e.g. "pass": "/sounds/ladder/pass.mp3".

Names you can use:
  roundStart, count, go, step, oneAway, wrong, pass, hint, back, tick, timeUp, overtime, roundWin, star,
  noWinner
  intro (music on the start screens), think (music while playing), raceMusic, overtimeMusic,
  winner (music at the end)

games/ladder/README.md says when each one plays. Anything left empty uses the built-in sound.
To play part of a file, add #t=START,END in seconds: "/sounds/ladder/effects.mp3#t=1.5,2.2"
For more than one file, make a list: ["/sounds/ladder/song-1.mp3", "/sounds/ladder/song-2.mp3"]
