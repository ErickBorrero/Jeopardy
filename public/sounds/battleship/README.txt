Put your own Battleship sounds (mp3) in this folder, then add them to games/battleship/config.json
under "sounds", e.g. "explosion": "/sounds/battleship/explosion.mp3".

Names you can use:
  fleetReady, battleStations, turn, launch, bomb, torpedo, radar, scorched, refresh, splash, explosion, sunk,
  fleetLost, tick, timeUp, winner
  intro (music on the start screens), placeMusic (music while hiding ships), battle (music during the battle)

games/battleship/README.md says when each one plays. Anything left empty uses the built-in sound.
To play part of a file, add #t=START,END in seconds: "/sounds/battleship/effects.mp3#t=1.5,2.2"
