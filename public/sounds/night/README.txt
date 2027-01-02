Put your own Children of the Night sounds (mp3) in this folder, then add them to games/night/config.json
under "sounds", e.g. "freeze": "/sounds/night/child-freezes-ice.mp3".

Music: intro (the start screens), forest (during the game), winnerChildren and winnerSeeker (the end, once)
Sounds: start, seekerTurn, childrenTurn, roll, step, branch, rustle, fork, freeze, wake, thaw, ping, catch, allCaught, fly, dive, leap, meet, pick, hurry,
childrenWin, seekerWins

games/night/README.md says when each one plays, and where the sounds that are here now come from.
Anything left empty uses the built-in sound (music stays silent).
To play part of a file, add #t=START,END in seconds: "/sounds/night/effects.mp3#t=1.5,2.2"
For more than one, make a list, and they take turns.
How loud each song is: "musicVolume" in games/night/config.json (0 to 1).
