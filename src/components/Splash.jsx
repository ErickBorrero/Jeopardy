import { config } from '../content.js';

// First screen. The click on this button counts as the user interaction browsers
// require, so the intro music can start right away on the team setup screen.
export default function Splash({ onEnter }) {
  return (
    <div className="setup splash">
      <h1 className="logo">{config.title}</h1>
      <button type="button" className="btn primary splash-btn" onClick={onEnter} autoFocus>
        Click to start
      </button>
      <a className="phone-link" href="/?room=">
        On a phone? Join as a buzzer
      </a>
    </div>
  );
}
