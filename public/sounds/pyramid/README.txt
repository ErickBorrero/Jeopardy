Put your own Pyramid sounds (mp3) in this folder, then add them to games/pyramid/config.json
under "sounds", e.g. "right": "/sounds/pyramid/ding.mp3".

Names you can use:
  pick, start, right, pass, foul, tick, timeUp, perfect, tie,
  circleIntro, circleRight, circleWin, circleLost, winner
  intro (music on the start screens), pickMusic (music until the clock starts), think (music during a round),
  circleMusic (music in the Winner's Circle)

games/pyramid/README.md says when each one plays. Anything left empty uses the built-in sound.
To play part of a file, add #t=START,END in seconds: "/sounds/pyramid/effects.mp3#t=1.5,2.2"
