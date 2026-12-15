# Wavelength: saving family bests to the Google Sheet

Wavelength always keeps the family best on the computer that runs the game. It also reads the
**Wavelength Scores** tab of the Google Sheet, so a best saved there counts on any computer.

A web page can read a shared sheet, but it can't write to one. For the game to add a row to the
sheet after each whole game, the sheet needs a small Apps Script. It's a one-time, 2-minute setup:

1. Open the Google Sheet, then choose **Extensions → Apps Script**.
2. Delete what's there and paste this:

```js
function doPost(e) {
  var d = JSON.parse(e.postData.contents);
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName('Wavelength Scores') || ss.insertSheet('Wavelength Scores');
  if (sh.getLastRow() === 0) sh.appendRow(['Date', 'Score', 'Deck', 'Cards Played', 'Bullseyes', 'Rating', 'Players', 'Set']);
  sh.appendRow([d.date, d.score, d.deck, d.cards, d.bullseyes, d.rating, d.players, d.set]);
  return ContentService.createTextOutput('ok');
}
```

3. Click **Deploy → New deployment**, pick **Web app**, set **Execute as: Me** and
   **Who has access: Anyone**, then **Deploy**. Approve the permissions Google asks for.
4. Copy the **Web app URL** (it ends in `/exec`) and paste it into
   `games/wavelength/config.json` as `"scoresUrl": "https://script.google.com/macros/s/.../exec"`.

Only whole games are saved (a game ended early doesn't count). The best is kept per deck size,
so a 7-card game is compared with other 7-card games.
