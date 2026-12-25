Wavelength sounds go here (mp3). Then list them in games/wavelength/config.json -> "sounds",
for example: "bullseye": "/sounds/wavelength/bullseye.mp3"

Sounds: deal, clue, lock, tick, reveal, bullseye (4 points), good (3), ok (2), miss (0),
bonusCard, winner. Music: intro (loops on the start screens), think (loops for the whole game).
How loud each song is: "musicVolume" in games/wavelength/config.json (0 to 1).
Any sound left blank uses the built-in version. One file can hold several sounds: "file.mp3#t=START,END".
