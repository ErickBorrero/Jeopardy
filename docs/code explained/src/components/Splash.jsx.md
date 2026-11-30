# `src/components/Splash.jsx` explained

**Role in the project:** The very first screen: the game title and one big "Click to start" button. It exists because browsers refuse to play audio until the user has interacted with the page. Clicking this button is that interaction, so the intro music can start the moment the team setup screen appears.

---

## 1. Import (line 1)

```jsx
import { config } from '../content.js';
```
Loads the game config (from `game/config.json`) so the title can be shown. Changing `"title"` in the config changes it here.

## 2. Explanatory comment (lines 3–4)
A note describing the purpose above: the click counts as the user interaction browsers require for audio.

## 3. The component (lines 5–14)

```jsx
export default function Splash({ onEnter }) {
```
A component that receives one prop, `onEnter`, a function supplied by `App`. Calling it tells `App` "the player clicked in" (`App` then sets `entered` to `true` and shows the setup screen).

### 3a. The wrapper (line 7)
`<div className="setup splash">` – re-uses the `setup` CSS class (centered column layout) and adds `splash` for extra top spacing.

### 3b. The title (line 8)
`<h1 className="logo">{config.title}</h1>` – the big gold game title. The curly braces insert the JavaScript value into the page.

### 3c. The button (lines 9–11)
```jsx
<button type="button" className="btn primary splash-btn" onClick={onEnter} autoFocus>
  Click to start
</button>
```
- `onClick={onEnter}` – runs the function from `App` when clicked.
- `type="button"` – marks it as a plain button (not a form submit).
- `autoFocus` – gives it keyboard focus immediately, so pressing Enter or Space also works (and also counts as an interaction for audio).
- `splash-btn` – the CSS class that makes it large.
