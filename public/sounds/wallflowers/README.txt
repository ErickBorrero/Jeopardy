Put your own Wallflowers sounds (mp3) in this folder, then add them to games/wallflowers/config.json
under "sounds", e.g. "whistle": "/sounds/wallflowers/whistle.mp3".

Music: intro (the start screens), vote (the vote on the map), hide (while hiders paint), hunt (during the hunt), reveal (visiting the
hiding spots), winner (the end of the game, once)
Sounds: voted, voteTick, mapPicked (all three: the vote on the map), count, go, ready, whistle, spray, found, hurry, tick, hidersWin, seekersWin, pick

games/wallflowers/README.md says when each one plays, and who made the songs that are here now. Anything left
empty uses the built-in sound (music stays silent).
To play part of a file, add #t=START,END in seconds: "/sounds/wallflowers/effects.mp3#t=1.5,2.2"
For more than one song, make a list: ["/sounds/wallflowers/song-1.mp3", "/sounds/wallflowers/song-2.mp3"]
How loud each song is: "musicVolume" in games/wallflowers/config.json (0 to 1). Keep hunt songs quiet, so
whistles can be heard.
