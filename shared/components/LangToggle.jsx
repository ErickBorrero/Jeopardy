import { langOfPhone, setPhoneLang, speaksSpanish, useBuzzHost } from '../phones/host.js';

// On the TV: the 🌐 next to a phone player's name puts that player's phone in Spanish (or back in English).
// Only shows in games that have Spanish for the phones.
export default function LangToggle({ name }) {
  useBuzzHost();
  if (!speaksSpanish()) return null;
  const es = langOfPhone(name) === 'es';
  return (
    <button type="button" className={`btn small lang-toggle ${es ? 'on' : ''}`} aria-pressed={es} title={`${name}'s phone: ${es ? 'Spanish' : 'English'}. Tap to change it.`} aria-label={`${name}'s phone in Spanish`} onClick={() => setPhoneLang(name, es ? 'en' : 'es')}>
      🌐 {es ? 'Español' : 'English'}
    </button>
  );
}
