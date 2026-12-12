import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { loadContent } from './content.js';
import './styles.css';

const root = createRoot(document.getElementById('root'));
root.render(<div className="loading">Loading questions…</div>);

loadContent().then(() =>
  root.render(
    <React.StrictMode>
      <App />
    </React.StrictMode>
  )
);
