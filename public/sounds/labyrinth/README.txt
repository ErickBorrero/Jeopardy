Put your own mp3s for Labyrinth here, then list them in games/labyrinth/config.json -> "sounds".

Music: intro (loops on setup and how to play), raceHedge (loops in a hedge maze), raceStone (loops in a stone
maze), race (loops in a maze without its own song)
How loud each song is: "musicVolume" in games/labyrinth/config.json (0 to 1).
Sounds: count, go, blackout, shift, peek, hint, finish, hurry, tick, roundOver, winner

Example: "race": "/sounds/labyrinth/race.mp3"
Use part of a file with #t=START,END (seconds): "/sounds/labyrinth/all.mp3#t=12,14.5"
Anything left blank uses a built-in sound (music stays silent).
