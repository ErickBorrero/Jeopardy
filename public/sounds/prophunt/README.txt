Put your own Prop Hunt sounds (mp3) in this folder, then add them to games/prophunt/config.json
under "sounds", e.g. "whistle": "/sounds/prophunt/whistle.mp3".

Music: intro (the start screens), vote (the vote on the map), hide (while hiders pick something), hunt (during the hunt), reveal (visiting
the hiding spots), winner (the end of the game, once)
Sounds: voted, voteTick, mapPicked (all three: the vote on the map), go, ready, count, huntStart, change, zap, miss, loaded, hit, found, whistle, hurry, tick, hidersWin,
seekersWin

games/prophunt/README.md says when each one plays, and where the songs and sounds that are here now come from.
Anything left empty uses the built-in sound (music stays silent).
To play part of a file, add #t=START,END in seconds: "/sounds/prophunt/effects.mp3#t=1.5,2.2"
For more than one, make a list, and they take turns: ["/sounds/prophunt/zap-1.mp3", "/sounds/prophunt/zap-2.mp3"]
How loud each song is: "musicVolume" in games/prophunt/config.json (0 to 1). Keep hunt songs quiet, so
whistles can be heard.
