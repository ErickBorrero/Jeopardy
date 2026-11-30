# `src/main.jsx` explained

**Role in the project:** This is the entry point of the whole React app. The browser loads `index.html`, which loads this file, and this file tells React "draw the `App` component inside the page." Nothing else happens here, so it's a very short file.

---

## 1. Imports (lines 1–4)

```jsx
import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './styles.css';
```

| Line | What it does | Why it exists |
| --- | --- | --- |
| 1 | Brings in `React` itself. | Needed for `<React.StrictMode>` further down. |
| 2 | Brings in `createRoot` from `react-dom/client`. | `react` describes UI; `react-dom` is the piece that actually puts that UI into a web page. `createRoot` is how you start a React app in the browser. |
| 3 | Brings in the `App` component (`src/App.jsx`). | `App` is the top of the component tree – every other screen lives inside it. |
| 4 | Brings in `styles.css`. | Importing a CSS file here (with no name) makes Vite include all the game's styles for the entire app. It only needs to be imported once, at the entry point. |

---

## 2. Starting the app (lines 6–10)

```jsx
createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
```

Read it from the inside out:

1. **`document.getElementById('root')` (line 6)** – finds the empty `<div id="root"></div>` in `index.html`. That empty div is the "slot" React will fill.
2. **`createRoot(...)` (line 6)** – tells React "this div is yours; you manage everything inside it."
3. **`.render(...)` (line 6)** – says what to draw inside that div.
4. **`<React.StrictMode>` (lines 7 and 9)** – a wrapper that does nothing visible. In development only, it runs extra checks and deliberately runs some code (like `useEffect` setup/cleanup) twice to help catch bugs. This is why, in dev mode, things such as the intro music's start/stop can appear to happen twice. In the production build (`npm run build`) it has no effect.
5. **`<App />` (line 8)** – the actual game. Everything you see on screen comes from this component.

---

## Quick summary

`index.html` → loads `main.jsx` → `main.jsx` finds the `#root` div and renders `<App />` → `App` decides which screen (splash, setup, board, final, results) to show.
