# Family Game Night

A React (Vite) site with games for in-person play: the TV shows the game, everyone's phone is their buzzer, card or controller, and the host can run it all from their own phone.

This page covers the whole repo: running it, hosting, the Google Sheet and how the code is laid out. How each game plays, its settings and its questions are in that game's README.

| Game | Address | Google Sheet tab |
| --- | --- | --- |
| [Jeopardy!](games/jeopardy/README.md) | `/?game=jeopardy` | one tab per board, listed in **Boards**, and **Kids Mix** |
| [Family Feud](games/feud/README.md) | `/?game=feud` | **Feud** |
| [Who Wants to Be a Millionaire](games/millionaire/README.md) | `/?game=millionaire` | **Millionaire** |
| [Chain Reaction](games/chain/README.md) | `/?game=chain` | **Chain Reaction** |
| [Wavelength](games/wavelength/README.md) | `/?game=wavelength` | **Wavelength**, **Wavelength Scores** |
| [Codenames](games/codenames/README.md) | `/?game=codenames` | **Codenames** |
| [Labyrinth](games/labyrinth/README.md) | `/?game=labyrinth` | none |
| [Wallflowers](games/wallflowers/README.md) | `/?game=wallflowers` | none |
| [Prop Hunt](games/prophunt/README.md) | `/?game=prophunt` | none |
| [Children of the Night](games/night/README.md) | `/?game=night` | none |
| [Bingo](games/bingo/README.md) | `/?game=bingo` | none |
| [Word Ladder](games/ladder/README.md) | `/?game=ladder` | **Word Ladder** |
| [Battleship](games/battleship/README.md) | `/?game=battleship` | none |
| [Pyramid](games/pyramid/README.md) | `/?game=pyramid` | **Pyramid** |

Without `?game=`, the site opens on the game closet, with a box for every game. The drawer at the bottom ("Can't decide?") opens a prize wheel that picks one.

**Without a TV:** every game can be played solo, right on a phone: tap its box, then **▶ Play on this phone**, or open the game's address plus `&play=phone`.

## Run it

```
npm install
npm run dev
```

Open the URL Vite prints (usually http://localhost:5173). Run `npm install` again after pulling changes that add a package.

Phones can join while you test locally: they need to be on the same Wi-Fi, and the QR code on the TV uses this computer's network address. Some computers, like one from work, don't let phones in. The test version works there (see [Hosting on Netlify](#hosting-on-netlify)).

## Checks before every deploy

One command, one answer: a green **PASS** or a red **FAIL. DO NOT DEPLOY** with the name of each check that failed.

```
npm test               # the games (about five minutes)
npm run check:sheet    # the real Google Sheet, read exactly like the games read it
```

They can't be forgotten:

- **`git push`** runs both first and stops if one fails (`.githooks/pre-push`, turned on by `npm install`).
- **Netlify** runs both before it builds (`npm run build`). If one fails, the site isn't updated and the live version stays as it is. A question the games would skip in the sheet stops the deploy too, with its tab and row number. The test version gets the same checks, so a problem shows up there first, for free.
- If the sheet can't be reached from this computer, the answer is a yellow **NOT CHECKED**, which isn't a pass. On Netlify, not reaching it is a failure.
- What's set up in Netlify, like the relay's login, doesn't change the answer. `npm test` puts a made-up relay in the settings, and `tests/setup.js` has to clear it away.
- Netlify's computer can be a lot slower and busier than yours, and that can't change the answer either. So a check waits for something with `until()` instead of for a number of seconds, and lets pretend time go by with `pass()` (both in `tests/play.jsx`). To find one that fails now and then: run it six or ten times at once.

What they check (`tests/`):

| File | What must always be true |
| --- | --- |
| `feud-fast-money.test.jsx` | Going to Fast Money from any point of a round works (it crashed the TV during a face-off) |
| `feud-turns.test.jsx` | In Family Feud the two players facing off stay the same when a phone goes to sleep, their buzz counts the moment the question appears, and turns go down each team's list |
| `feud-one-phone.test.jsx` | Family Feud with one phone per team: the setup screen, the QR code screen and the phones all say so, each phone is its team's buzzer and never its owner's, and the players' names can be left out. Whole games in both languages, also when a phone goes to sleep, is replaced, or too many scan in. The choice stays for the next game |
| `feud-answers.test.jsx` | Fast Money's answers are typed in on the host's phone once the clock has stopped, and nothing is revealed before that. Then every answer comes up first, and its points after it. At 200 points it's won, also when the first player gets there alone |
| `feud-kids.test.jsx` | Family Feud's kids' version has its own questions, which never mix with the regular ones, and more time for Fast Money. Kids start with one phone per team, and play a whole game that way, with the host's phone. In both versions the questions of the last game don't come right back |
| `jeopardy-kids.test.jsx` | Jeopardy's kids' version has six new categories for every game, until they have all been played, and keeps them through a refresh. Kids start with one phone per team, and play a whole game that way: buzzing in, a Daily Double, the Final, and the next game with the same teams. Teams where everybody has their own phone |
| `feud-music.test.jsx` | Whole games of Family Feud, listening: every round starts with the intro song while the two players come up, it gets quiet when the question is up, and the sound button stops it on every screen |
| `sheet.test.js`, `live/sheet.test.js`, `sheet-rules.js` | The games use every row of the sheet (Google left out number answers and Fastest Finger rows, and the game skipped them silently) |
| `spanish-phones.test.jsx` | A Spanish phone is all in Spanish, answers in the same order as in English, and no phone is sent an answer before the TV shows it |
| `spanish-text.test.js` | Every built-in question, card and phone button has its Spanish |
| `phones.test.jsx` | A removed player can come back; the TV remembers each player's language; everybody comes back after a dropped connection |
| `pick-color.test.jsx` | On the join screen everybody picks the color of their game piece with two arrows, and nobody can take somebody else's. The TV and the games show the same color, a phone that went to sleep gets it back, and teams keep their own |
| `battleship.test.js` | Battles start and end, also with only computer captains. The message after a shot names the square that was hit |
| `battleship-teams.test.jsx` | Battleship teams, all at once: everybody fires in every round, both teams get as many shots, two teammates never fire at the same square, a phone that's gone leaves its shot to the others, and anybody on the team can fire Scorched Earth. Also on the TV, the phones and the host's phone |
| `battleship-pairs.test.jsx` | Battleship in teams of two: twelve phones join, hide their ships in pairs and all fire in one round. Every pair gets two shots, also somebody without a partner, people can trade places in setup, and only a partner's phone hears where somebody is aiming |
| `battleship-scorched.test.jsx` | Scorched Earth in Battleship's teams never gets stuck: everybody on the team can aim it and the first one to press FIRE fires it, also as the last shot of a sunk fleet, and also when a phone goes dark or comes back in the middle of aiming. Whole battles with phones that come and go |
| `ladder.test.jsx` | In Word Ladder on one screen, a letter that somebody picked but never played isn't there for the next player |
| `ladder-points.test.jsx` | In Word Ladder's Take turns every word that gets closer earns points, whoever plays the last one, and the points for a ladder nobody finishes stay. Every step on the way the game shows counts, for all the pairs. A hint from the host shows which letter to change and costs 20 points, and Undo gives them back. The points are on the TV and the phones, somebody is always alone in front at the end, and a game or a setup from when there were teams of two still opens. Ten people can race |
| `ladder-host.test.jsx` | In Word Ladder, only the host remote and the TV start a ladder and go on to the next one, never a player's phone, whether they take turns, race or play solo. The phones still play words, pass, step back and get hints. When the host remote drops off in the middle of a race, the TV carries on |
| `ladder-sounds.test.jsx` | Whole games of Word Ladder, listening: the notes climb, the songs wait for "go", and the winner song is heard over the cheer and stops when the sound is turned off |
| `music-loops.test.jsx` | Background music starts over when it ends: every long song in every game, on the TV and right on a phone (Wavelength went quiet after 3 minutes). It fails when a new long song isn't in its list |
| `bingo-cards.test.jsx` | In Bingo every word has a picture that nothing else on the card has, the FREE square included (on the Christmas cards it was a present, like Present). A game that was saved before a word was replaced doesn't get stuck |
| `pyramid.test.js` | Pyramid's rules, clock and undo work, only the clue-giver's phone gets the words, and a category stays away for many games |
| `pyramid-host.test.jsx` | In Pyramid, only the host remote and the TV start the clock, mark the words and go on after a round, never a team's phone, in the Winner's Circle too. The team still picks its category and who gives the clues. When the host remote drops off in the middle of a round, the TV carries on |
| `codenames.test.jsx` | Codenames' rules: clues, guesses, the clock, co-op, and every way a game can end. Only the spymasters' phones get the key. When you play alone, the computer always has a clean clue. After Play again the team that lost goes first (it was the same team every time), you hear it when time runs out, and words from the last games don't come right back |
| `wavelength.test.jsx` | Wavelength's rules: the points, the family dial, bonus cards, the clock and the family best. Only the hinter's phone gets the target before the reveal, and cards from the last game don't come right back |
| `wallflowers.test.js` | Wallflowers' rules. Seekers jump twice as high as hiders, and computer seekers hop up on things to look for them. The paint helper copies what's behind you without squares, and the colors arrive on the TV and the other phones as they were |
| `wallflowers-phone.test.jsx` | A hider under a table can see themselves on their phone. The jump button takes a seeker twice as high as a hider |
| `wallflowers-spray.test.jsx` | An empty spray bottle in Wallflowers is silent, however fast somebody taps and however slow the Wi-Fi is, and it fills up on time. With unlimited sprays turned on in setup it never runs out. A hider is out after as many sprays as setup says, with a moment to run after each one, and a computer hider runs and hides again |
| `prophunt.test.js` | Prop Hunt's rules: who can zap whom and when, points, whistles, and how long changing takes. A computer hider who can't get to a thing goes for another one |
| `prophunt-play.test.jsx` | A whole game of Prop Hunt with four phones: hiding, zaps, running away, votes and a winner. A hider can only turn into what's really there, and has to wait before changing again. The blaster takes as long to load after a hit and after a miss as setup says, also when the Wi-Fi is slow |
| `night.test.js` | The rules of Children of the Night: nobody gets through the light, whatever their phone says, what each of the six children can do, the Seeker is never told where somebody is hiding, and who wins. Whole games between computer players always end |
| `night-play.test.jsx` | A whole game of Children of the Night with three phones, the host remote and no 3D: hiding, the lantern, freezing, waking, fireflies and meeting. One right on a phone, and one that goes on after a refresh |
| `places/` | Every place of Wallflowers and Prop Hunt, in a file of its own. Every room can be reached, nobody runs through a wall, and no hider can disappear inside something. A seeker can jump up on everything they fit on, and always gets down again, and a hider who climbed onto something is never out of sight for good. However the things are shuffled, nothing sticks into anything else, doorways stay free and every room can be reached. A hider who stops walking is put down neatly, and nobody can turn into something on the other side of a wall. Computer hiders and seekers find their way. Nothing is in front of the camera that shows the hiding spots at the end |
| `hideseek.test.js` | Every place of those two games has its checks, there's always a way to walk to a spot, and computer players end up in the room they were going to |
| `first-seekers.test.jsx` | In Wallflowers and Prop Hunt, whoever the host picks on the TV or on their phone seeks first, also after Play again, and then everybody else gets a turn |
| `map-vote.test.jsx` | In Wallflowers and Prop Hunt, three maps come up for a vote before every round, never the one that was just played, and the one with the most votes is played. A phone that's asleep doesn't hold it up, and every map has its picture |
| `hideseek-music.test.jsx` | Whole games of Wallflowers and Prop Hunt, listening: every part of a round has its own songs, they take turns, they step back when somebody whistles, and the winner song is heard over the cheer and doesn't go on into the next game. The start screen says who made the songs |
| `soundbox.test.js` | What plays the sounds and songs of those two and Children of the Night: small sounds are loaded ahead of time, a list takes turns, a song waits for the sound before it, and an empty slot plays the built-in sound |
| `home.test.jsx` | Every game in `games/` has its own picture, a box in the closet and a slice on the prize wheel, on the TV and on a phone, and its name can be read everywhere. The wheel stops at the game it says, and every game has the same chance |
| `games-open.test.jsx` | The home screen and all the games open, on the TV and right on a phone. Their QR codes open the site they're on, so phones that join the test version don't end up on the live one |
| `how-to-play.test.js` | On a small phone, the steps of "How to play" stay inside their box |
| `phone-titles.test.jsx` | The name of every game fits on a phone when you play right on it, also on an iPhone, which has other lettering (WALLFLOWERS was wider than the screen, and the page slid sideways) |
| `netlify-badge.test.jsx` | On a phone, the buttons at the bottom of the screen stay clear of Netlify's badge (it was in front of Wallflowers' Pose, Paint and Done painting). The home screen's do that on the TV too |
| `no-3d.test.jsx` | The 3D games cope with a browser that won't draw 3D, or whose graphics crash halfway (Chrome did that on the laptop). Battleship goes on on a flat board, and the others say how to get 3D back. Old games hand their graphics memory back. On a big TV they don't draw more than they need to |
| `sharpness.test.js` | A 3D game draws at most Full HD on the TV. On a computer that can't keep up, the picture gets softer within seconds, and it stays sharp when that wouldn't help |
| `lag.test.jsx` | On the TV, people in Labyrinth, Wallflowers and Prop Hunt walk smoothly, also when their messages come in unevenly over a busy Wi-Fi. The 📱 panel tells whose phone is slow |
| `cant-reach.test.jsx` | A phone that can't reach the TV says what to do about it after a few seconds, in both languages. The browser and the phone it's on decide what |
| `relay.test.js` | Both ways to set up a relay work, nobody waits for one that doesn't answer, and the 📱 panel tells whether it works |

**Every bug that gets fixed gets a check here, in the same change.** Put the bug back for a moment and see the check fail before trusting it.
They run in a pretend browser: 3D speed, sound and real phones still need a try on the real thing.

## Hosting on Netlify

`netlify.toml` already has the settings. In Netlify, choose **Add new site → Import an existing project → GitHub** and pick this repo. Netlify reads the build command (`npm run build`) and publish folder (`dist`) from the file. The build runs all the checks first (see above).

After that, every push to `main` redeploys the site, and each deploy uses 15 Netlify credits. Try a change on the test version first.

**The test version** is at `https://pending-changes--family-game-night-863.netlify.app`. Every push to the `pending-changes` branch updates it in about seven minutes, after the same checks and with the same settings (the relay too). That doesn't use any credits, and the live site stays as it is.

- Its QR codes open the test version on the phones too, so a whole game can be tried with the real TV and real phones.
- Browsers see it as another site. It doesn't know the names and best scores that the live site has saved, and playing there doesn't change them.
- Visits count like on the live site, at 20 credits per GB. All the games with all their music are about 0.1 GB.
- It's a switch in Netlify: **Project configuration → Developer settings → Branches and deploy contexts → Configure → Let me add individual branches**, with `pending-changes` in the list.

**The "Powered by Netlify" badge** in the bottom right corner is a switch in Netlify: **Project configuration → General → Powered by Netlify badge**. While it's on, every phone page keeps room for it at the bottom (`--badge` in `shared/styles.css`). Buttons that a game pins to the bottom of the phone itself need `var(--badge)` too.

## The Google Sheet (change questions without a redeploy)

All the games read one Google Sheet, set as `sheetUrl` in `shared/config.json`. They load it every time the page opens: edit the sheet, refresh the game, and the new questions are there.

**One-time setup**

1. Make a Google Sheet with a tab for each game, named as in the table above. Most games have a `sheet-starter.csv` in their folder with the built-in content in the right format: **File → Import → Upload**, then choose **Insert new sheet(s)** and rename the tab.
2. Choose **Share → General access → Anyone with the link → Viewer**, then copy the link.
3. Paste the link into `shared/config.json` as `"sheetUrl"` and commit. This is the last commit you need for question changes.

Use the normal share link, not a "Publish to web" link: the games look tabs up by name, and only the share link allows that.

If the sheet or a tab can't be loaded, that game uses the built-in questions in its folder. To always use the built-in ones, leave `sheetUrl` empty (`""`). A game can also use a different sheet: set `sheetUrl` in its own `config.json`.

The columns for each tab are in each game's README.

## Spanish on a player's phone

In **Jeopardy, Family Feud, Millionaire and Codenames**, any player's phone can be in Spanish while the TV stays in English. That phone shows the questions, answers or cards in Spanish, and its buttons too. Everyone else's phone stays in English.

- Turn it on with **🌐** on the phone itself, or next to the player's name on the TV (setup screen, or the 📱 panel at any time). The TV remembers it by name.
- A Spanish phone never shows more than the TV does: answers appear only once they're up on the TV.
- The host remote shows the Spanish answer under the English one in Jeopardy and Family Feud.
- The translations are in the Google Sheet, in their own columns with **(Spanish)** in the name. They're only for the phones. An empty cell uses the built-in translation if there is one, otherwise the English.
- The code: `shared/phones/spanish.jsx` (words and shared screens), `langs.js` (which games have it), `shared/components/LangToggle.jsx` (the button on the TV).

## Phones and the host remote

- **Players** scan the QR code in the 📱 panel on the TV (or open `/?room=CODE`) and type their name. There's no app to install.
- **Everybody has a game piece**, and picks its color with the two arrows on their phone until the game starts. The arrows have the color that comes next, and skip the ones other people have. A phone remembers its color for the next game. In Labyrinth, Wallflowers, Prop Hunt and Battleship (not in teams) people play in the color of their piece. Teams have their own colors. To look at the TV's join screen without phones: `/?game=<name>&demo=join`, and with `&phone` behind it, what a phone shows.
- **One phone per team** is a setting in Family Feud and Jeopardy (kids start with it): only one phone for each team scans in, without a name, and it's the whole team's buzzer. Another game that wants it gives `syncGame` in `shared/phones/host.js` its teams on the setup screen already, with `onePhone: true`. The switch and the team list are in `shared/components/TeamPicker.jsx`.
- **The host** scans the "Host remote" code in the same panel. It shows the answers, so only the host should scan it.
- Phones talk straight to the TV over WebRTC, using [PeerJS](https://peerjs.com). Its free cloud server only introduces them to each other.

### A phone can't connect

A phone has to be able to reach the TV computer. After a few seconds of trying, the phone itself says what can be in the way:

- **Android 17 and newer** keep every browser away from other devices in the house until it's allowed: Settings → Apps → Chrome → Permissions → Nearby devices → Allow. ([Android's explanation](https://developer.android.com/privacy-and-security/local-network-permission))
- **iPhones** do that too, except for Safari: Settings → Privacy & Security → Local Network.
- **Another network**: mobile data, or a guest or public Wi-Fi that keeps devices apart. A VPN on the phone does the same.

A relay gets phones in without any of that. It's a server on the internet that passes the messages on, and only the phones
that can't reach the TV by themselves use it. Set one up in a `.env` file or in Netlify's environment variables. It counts
from the next deploy on, and then **📶 Laggy, or a phone can't get in?** in the TV's 📱 panel shows whether it works.

| Variable | What it does |
| --- | --- |
| `VITE_TURN_SERVER`, `VITE_TURN_USERNAME`, `VITE_TURN_PASSWORD` | A relay with a fixed login, like a free [ExpressTURN](https://www.expressturn.com) account. Its server is `free.expressturn.com:3478`. |
| `VITE_TURN_CREDENTIALS_URL` | Or a relay that hands out logins: the credentials URL of a free Metered / Open Relay account. |
| `VITE_PEER_HOST`, `VITE_PEER_PORT`, `VITE_PEER_PATH`, `VITE_PEER_SECURE` | Use your own PeerJS server instead of the free one. |

The relay's login ends up in the site's code, where anybody who digs can find it. Don't use a password that's used anywhere else.

### A game is laggy

Open the 📱 panel on the TV, then **📶 Laggy, or a phone can't get in?** It shows who is slow:

- **This computer**: how many pictures a second it draws (60 is best, under 25 is red), how big the 3D picture is right now, and which graphics chip draws it. Laptops are slower without their charger. "No graphics chip" makes everything slow: after its graphics crash a few times, Chrome does without until it's restarted (`chrome://restart`).
- **Every phone**: how long its messages take, whether there are hiccups, and whether it goes through the relay.
- **All green, and the TV is still behind the phones?** Then it's the way from the computer to the TV. Use a cable: a picture that's sent to the TV over Wi-Fi comes late.

The 3D games look after themselves: they draw at most Full HD on the TV, and a computer that can't keep up gets a softer picture instead of a stuttering one. Other people's steps show up on the TV a blink later than on their own phone, so that a hiccup in the Wi-Fi doesn't show.

## Sounds

Sound files live in `public/sounds/<game>/` and are listed in that game's `config.json` under `"sounds"`. They stay under `public/` because that's the folder the site serves files from.

- An empty name (`""`) uses the built-in sound. Music without a file is silent.
- Most games can use part of a file: `"file.mp3#t=START,END"` (seconds).
- Background music starts over when it ends, a part of a file too: play it with `playFile(file, true)` from `shared/sounds.js`. Only the winner songs, and the short jingle on Chain Reaction's start screen, play once.
- Word Ladder, Wallflowers and Prop Hunt can have a list of songs that take turns. Word Ladder has a player of its own for that in its `sounds.js`; the other two share `shared/soundbox.js`, like Children of the Night.
- The winner cheer, the fireworks and the default buzz are shared by several games, so they're in `shared/config.json`. The prize wheel's two sounds are there too (`wheelTick` and `wheelStop`), and their files go in `public/sounds/home/`. So are the join screen's (`joinIn`: a player's game piece lands on the shelf, `pickColor`: somebody changes its color).

## How the repo is laid out

```
index.html, main.jsx    the start: looks at the address and opens the right game or phone page
games/<game>/           everything for one game: README, screens, rules, settings, built-in questions
shared/                 what the games have in common
  config.json           the Google Sheet link and the shared sounds
  styles.css            buttons, setup screens, phones
  home/                 the home screen: the game closet and the prize wheel. games.js is the list of games
  sheet.js, csv.js      reading the Google Sheet
  sounds.js             mute, built-in tones, shared sounds
  soundbox.js           a game's own sounds and music, from the slots in its config (Wallflowers, Prop Hunt and Children of the Night)
  time.js, format.js    clocks and money
  cards.js              the next cards: new ones first, and later the ones from longest ago (Codenames, Wavelength, Family Feud and Jeopardy for kids)
  match.js              is a typed answer right? (solo Jeopardy and Family Feud), and is it the same player?
  play.js               playing right on a phone (`&play=phone`)
  awake.js              keeps a phone's screen on, so it doesn't drop off the TV
  start3d.js            for the 3D games: a browser that won't draw 3D, graphics that crash, giving the memory back, and which chip draws
  painted.js            for the 3D games: textures that survive a graphics crash
  sharpness.js          for the 3D games: how sharp to draw, so the TV computer or phone can keep up
  depth.js              for the 3D games: no work on walls that are hidden behind other ones (TV only)
  hideseek/             what Wallflowers and Prop Hunt have in common
    README.md             how a place is made, and what it has to do to pass its checks
    house.js, museum.js, prison.js…   the places, a file each, with everything that's loose in them. index.js lists them
    building.js, parts.js floors, walls and doorways from a list of rooms, and turning and measuring what's drawn
    outdoors.js           market stalls, ticket booths, lampposts and strings of lights, for places with an outside
    things.js             drawing chairs, plants, traffic cones and all the other loose things
    map.js, paths.js      building blocks for places, walls and walking, and how the computer finds its way
    bud.js                the characters
    stage.js              the 3D scene and its cameras, with textures.js for the wallpapers and pictures
    rules.js              rounds, seekers, hits, points, whistles, votes
    FirstSeekers.jsx      "Who seeks first?", on the TV and on the host's phone
    MapVote.jsx           the vote on the map before every round, on the TV and all the phones
    camera.js             the camera behind somebody who walks, for Children of the Night
    moves.js, Stick.jsx, whistle.js   smooth moves, the thumb stick, and the built-in whistle
  components/           phones panel, team picker, the Regular / Kids switch, How to play, winner celebration, the phone start screen
  phones/               connecting phones to the TV
    host.js             the TV's side
    pawns.js, Pawn.jsx  the game pieces and their colors, on the join screen and in games with a color for every player
    smooth.js           other people's moves look smooth on the TV when messages come in unevenly
    PhoneEntry.jsx      what a player's phone opens: joining, the Jeopardy / Feud buzzer, or the game's own phone screen
    TeamPhone.jsx       with one phone per team: "Which team is this phone for?"
    spanish.jsx         Spanish for the phones
    useHostRemote.js    the host remote's side
public/sounds/<game>/   sound files
public/home/            the home screen's pictures: one for every game, the wooden closet and the wheel
public/night/           the six children of Children of the Night: their portraits, masks and skins
public/maps/            pictures of the maps of Wallflowers and Prop Hunt, for the vote (`art/maps.mjs` draws them)
art/                    draws those pictures. Its README says how to make one for a new game
tests/                  the checks that run before every deploy
```

Most game folders use the same file names: `<Game>App.jsx` (the TV), `Phone.jsx` (players), `Remote.jsx` (host), `game.js` (the rules), `content.js` (loading questions), `sounds.js`, `config.json`, and a `.css` file. Games don't import from each other. Anything two games need goes in `shared/`.

## Adding a game

1. Make `games/<name>/` with the files above and a `README.md`.
2. `main.jsx`: add the `?game=<name>` page and the `&host=<name>` remote.
3. Give it a picture of its own ([art/README.md](art/README.md)) and add it to `shared/home/games.js`. That puts its box in the closet and its slice on the prize wheel. The `phone` line there is what it's like to play it alone. Until all of that is there, `tests/home.test.jsx` fails.
4. `shared/phones/PhoneEntry.jsx`: show the game's `Phone.jsx` when `game.kind` is `<name>`.
   If every player has a color in it, let it be the one they picked: `playerColors` in `shared/phones/pawns.js`, like in Labyrinth. Add its colors to `tests/pick-color.test.jsx`.
5. Show `shared/components/HowToPlay.jsx` after setup, and again from a ❓ button. Each game passes its own steps.
   A 3D game also uses `start3d.js`, `painted.js`, `sharpness.js` and `depth.js` from `shared/`, and `shared/phones/smooth.js` when the TV shows moves that come from phones.
6. Put its sounds in `public/sounds/<name>/`, and its questions in a new tab of the Google Sheet if it has any.
7. Add it to the table at the top of this page.
   Also add it to the checks: `tests/games-open.test.jsx`, a test of a whole game, and a rule for its sheet tab in `tests/sheet-rules.js`.
8. Let it be played solo, right on a phone (`HERE` from `shared/play.js` is true). Show `PhoneStart.jsx` in place of the setup screen, don't start the phone connection, and save under `saveKey(...)`. Then one of:
   - the TV screen, if it fits a phone (Word Ladder, Millionaire)
   - the game's own phone screen, through `HerePhone.jsx`: the page is the TV and the phone at once (Labyrinth, Wallflowers, Prop Hunt, Children of the Night, Bingo, Chain Reaction, Battleship)
   - a separate `Solo.jsx` built with `SoloGame.jsx`, when playing alone needs its own rules (Jeopardy, Family Feud, Wavelength, Codenames, Pyramid)
