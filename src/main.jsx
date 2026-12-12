import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import PhoneEntry from './components/BuzzerPhone.jsx';
import { loadContent } from './content.js';
import './styles.css';

const root = createRoot(document.getElementById('root'));

// Phones open the same site with ?room=CODE and get the buzzer page instead of the game.
const room = new URLSearchParams(window.location.search).get('room');

if (room !== null) {
  root.render(<PhoneEntry code={room.trim().toUpperCase()} />);
} else {
  root.render(<div className="loading">Loading questions…</div>);
  loadContent().then(() =>
    root.render(
      <React.StrictMode>
        <App />
      </React.StrictMode>
    )
  );
}
