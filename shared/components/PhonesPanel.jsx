// The TV's join screen, for turning phones on: the game's box with the QR code on it, everybody who's in as game
// pieces on a shelf, and behind the drawer the host remote's code. It's a picture of the game closet (public/join/),
// so everything is placed in --u, one dot of a 1920 x 1080 drawing (join.css).
import { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { joinUrls } from '../phones/peer.js';
import { GAMES, picture } from '../home/games.js';
import { wide } from '../home/letters.js';
import { DOT } from '../phones/pawns.js';
import Pawn from '../phones/Pawn.jsx';
import Connections from './Connections.jsx';
import { playSound } from '../sounds.js';
import { langOfPhone, onePhonePerTeam, onTeams, setPhoneLang, speaksSpanish, startHost, stopHost, teamPieces, useBuzzHost } from '../phones/host.js';
import './join.css';

const at = (left, top, width, height, more) => ({ left: u(left), top: u(top), width: width && u(width), height: height && u(height), ...more });
const u = (n) => `calc(${Math.round(n * 100) / 100} * var(--u))`;
const FEET = 0.0036; // how far above its lower edge a toy's stand ends, in parts of the picture
// The box's cover is wider than its side: a print that needs another cut there.
const COVERS = { prophunt: 'repeating-linear-gradient(-55deg, #ff7420 0 calc(26 * var(--u)), #fff6e0 calc(26 * var(--u)) calc(52 * var(--u))) 100% 0 / calc(88 * var(--u)) 100% no-repeat, linear-gradient(100deg, #35267a, #6a50bb 60%, #35267a)' };

function useQr(link) {
  const [qr, setQr] = useState(null);
  useEffect(() => {
    setQr(null);
    if (link) QRCode.toDataURL(link, { margin: 4, width: 1120, errorCorrectionLevel: 'M' }).then(setQr, () => setQr(null));
  }, [link]);
  return qr;
}

export default function PhonesPanel({ game, teams, onClose }) {
  const host = useBuzzHost();
  const g = GAMES.find((x) => x.id === game);
  const urls = host.code && host.status === 'ready' ? joinUrls(host.code) : [];
  const [which, setWhich] = useState(0);
  const url = urls[which % Math.max(1, urls.length)];
  const remoteUrl = urls[0] ? `${urls[0]}&host=${game === 'feud' ? '1' : game}` : null;
  const qr = useQr(url);
  const remoteQr = useQr(remoteUrl);
  const [back, setBack] = useState(false); // the box turned around: the host remote's code
  const [trouble, setTrouble] = useState(false);
  const on = host.status !== 'off';
  const ready = host.status === 'ready';
  const one = onePhonePerTeam();

  const ink = back ? '#ffcc33' : g.ink;
  const name = back ? 'HOST ONLY' : g.name;
  const [first, ...rest] = (url ? new URL(url).host : '').split('.');
  const code = host.code ?? '';

  return (
    <div className="join-screen phones-panel">
      <div className="join-stage">
        <h2 className="join-sr">Scan to join</h2>

        <section className={`join-box ${back ? 'turned' : ''}`} key={back ? 'back' : 'front'} style={at(118, 214, 648, 684, { background: back ? 'linear-gradient(100deg, #17191f, #2f3440 55%, #17191f)' : (COVERS[game] ?? g.print) })}>
          <div className="join-rim" style={{ borderColor: ink }} />
          <h3 style={{ color: ink, fontSize: u(Math.min(66, 558 / wide(name))), height: u(88) }}>{name}</h3>
          <div className="join-card" style={at(44, 100, 560, 560)}>
            {ready && (back ? remoteQr : qr) && <img src={back ? remoteQr : qr} alt={back ? 'QR code for the host’s remote' : 'QR code to join'} />}
            {!on && (
              <div className="join-off">
                <p>{one ? 'Each team joins with one phone. It just scans a QR code, no app needed.' : 'Let everyone join from their phone. They just scan a QR code, no app needed.'}</p>
                <button type="button" className="join-yellow" onClick={startHost}>Turn on phone buzzers</button>
              </div>
            )}
            {host.status === 'connecting' && <div className="join-off"><p>Setting up…</p></div>}
            {host.status === 'error' && <div className="join-off"><p>{host.error}</p></div>}
          </div>
        </section>

        {back ? (
          <>
            <img src="/join/remote.webp" alt="" style={at(837, 222, 300, 300)} />
            <div className="join-note" style={at(830, 580, 314, 300, { fontSize: u(29), lineHeight: 1.36 })}>
              Only the host scans this side. It runs the game from the couch.{host.remotes ? ` (${host.remotes} connected)` : ''}
            </div>
          </>
        ) : (
          <>
            <img className="join-toy" src={picture(g)} alt="" style={at(829, 539 - 316 + FEET * 316, 316, 316)} />
            {ready && url && (
              <>
                <div className="join-note" style={at(812, 584, 350, 210, { gap: u(6) })}>
                  <span style={{ fontSize: u(25) }}>No camera? Open</span>
                  <strong style={{ fontSize: u(28) }}>{first}<br />.{rest.join('.')}</strong>
                  <span style={{ fontSize: u(25) }}>and type this code:</span>
                </div>
                {[...code].map((c, i) => (
                  <div className="join-tile" key={i} style={at(987 - 167.5 + i * 85, 813, 80, 80, { fontSize: u(58), transform: `rotate(${[-1.6, 1.1, -0.7, 1.7][i]}deg)` })}>{c}</div>
                ))}
              </>
            )}
          </>
        )}

        <button type="button" className="join-drawer" style={at(251, 941, 760, 62)} disabled={!ready} onClick={() => setBack(!back)}>
          <img src="/join/remote.webp" alt="" />
          <span>{back ? 'Not the host?' : 'Are you the host?'} <em>{back ? 'Turn the box around' : 'Get the remote'}</em></span>
        </button>

        <Players teams={teams} />

        <div className="join-buttons" style={at(1236, 900, 640, 93)}>
          <button type="button" className="join-yellow" onClick={onClose}>{one ? '✓ Done' : '✓ Everyone’s in'}</button>
          {on && <button type="button" className="join-ghost" onClick={() => setTrouble(true)}>Phone trouble?</button>}
        </div>

        {on && (
          <div className="join-trouble" hidden={!trouble}>
            <div className="join-sheet">
              {urls.length > 1 && <button type="button" className="btn" onClick={() => setWhich(which + 1)}>Phones can't connect? Try another address</button>}
              {url && <div className="join-url">{url}</div>}
              <Connections />
              <button type="button" className="btn small" onClick={stopHost}>Turn off phone buzzers</button>
              <button type="button" className="btn primary" onClick={() => setTrouble(false)}>Back</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// Everybody who's in, as pieces on two shelves. With two teams, each has a shelf and its color. With one phone per team, it's
// one piece for each team, and it's plain wood until the team's phone is in.
function Players({ teams }) {
  const host = useBuzzHost();
  const one = onePhonePerTeam();
  const team = onTeams() && teams.length > 0;
  const shelfPerTeam = team && teams.length <= 2;
  // Once each, even with two phones on one name.
  const named = [...new Map(host.phones.filter((p) => p.name && !host.removed.includes(p.name.toLowerCase())).map((p) => [p.name.toLowerCase(), p])).values()];
  const typing = host.phones.filter((p) => !p.name).length;
  const picking = team ? named.filter((p) => p.team == null).length : 0;
  const all = [...(shelfPerTeam ? named.filter((p) => p.team != null) : named), ...Array.from({ length: shelfPerTeam ? 0 : typing }, () => ({ name: '…', color: 'plain', typing: true }))];
  const spots = teams.map(({ name }, i) => {
    const phone = host.phones.find((p) => p.team === i);
    return { name, team: i, color: phone?.color ?? 'plain', waiting: !phone, plate: !shelfPerTeam ? name : phone ? 'Phone is in' : 'Needs a phone' };
  });
  const pieces = one ? spots : all;
  const rows = shelfPerTeam ? teams.map((_, i) => pieces.filter((p) => p.team === i)) : pieces.length <= 4 ? [pieces] : [pieces.slice(0, Math.ceil(pieces.length / 2)), pieces.slice(Math.ceil(pieces.length / 2))];

  // A piece that lands makes its sound.
  const before = useRef(named.length);
  useEffect(() => {
    if (named.length > before.current) playSound('joinIn');
    before.current = named.length;
  }, [named.length]);
  // So does one that changes its color, but not once for every tap when a few kids go through all of them at once.
  const colors = useRef(new Map());
  const quiet = useRef(0);
  useEffect(() => {
    const changed = named.some((p) => (colors.current.get(p.name.toLowerCase()) ?? p.color) !== p.color);
    colors.current = new Map(named.map((p) => [p.name.toLowerCase(), p.color]));
    if (!changed || team || Date.now() < quiet.current) return;
    quiet.current = Date.now() + 150;
    playSound('pickColor');
  });

  // One phone per team: nobody has a name to tap, and the phone itself has a button for Spanish.
  const spanish = speaksSpanish() && !one;
  const n = named.length;
  const say = one ? whoIsMissing(spots, typing) : n || typing ? `${n} ${n === 1 ? 'is' : 'are'} in${typing ? `, ${typing} ${typing === 1 ? 'is typing a name' : 'are typing their names'}` : ''}${picking ? `, ${picking} still picking a team` : ''}` : 'Nobody yet. Scan to put your piece here.';
  const shelves = [455, 775];
  const [top, size, line] = shelfPerTeam ? [48, 76, 134] : [56, 88, 154];
  return (
    <>
      <h3 className="join-title" style={at(1236, top, 640, 88, { fontSize: u(one ? 62 : size) })}>{one ? 'ONE PHONE PER TEAM' : 'WHO’S PLAYING?'}</h3>
      <p className="join-say" style={at(1236, line, 640, 42, { fontSize: u(Math.min(shelfPerTeam ? 27 : 29, one ? 600 / wide(say.toUpperCase()) : 99)) })}>{say}{spanish && shelfPerTeam && n ? '. Tap a name for Spanish.' : ''}</p>
      {team && !one && !shelfPerTeam && named.some((p) => p.team != null && teams[p.team]?.name !== p.name) && (
        <p className="join-say join-legend" style={at(1236, line + 40, 640, 34, { fontSize: u(Math.min(24, 640 / teams.reduce((w, t) => w + wide(t.name) + 2.1, 0))), gap: u(teams.length > 4 ? 14 : 22) })}>
          {teams.map((t, i) => (
            <span key={i}><i style={{ background: DOT[teamPieces()[i]] }} />{t.name}</span>
          ))}
        </p>
      )}
      {shelfPerTeam && teams.map((t, i) => (
        <h4 className="join-team" key={i} style={at(1236, shelves[i] - 243, 640, 44, { fontSize: u(Math.min(38, 600 / wide(t.name.toUpperCase()))) })}>{t.name}</h4>
      ))}
      {rows.map((row, r) => {
        const cell = Math.min(one && shelfPerTeam ? 250 : 168, 640 / Math.max(1, row.length));
        const from = 1236 + (640 - cell * row.length) / 2;
        const high = Math.min(shelfPerTeam ? 188 : 226, (cell / 1.36) * 2.2);
        const h = high / 0.917;
        const w = (h * 1.6) / 2.4;
        return row.map((p, i) => {
          const x = from + cell * (i + 0.5);
          const es = spanish && !p.typing && langOfPhone(p.name) === 'es';
          const pw = cell - (cell < 120 ? 6 : 12);
          const text = (p.plate ?? p.name).toUpperCase();
          const Plate = spanish && !p.typing ? 'button' : 'div';
          return (
            <div key={p.typing ? `typing-${r}-${i}` : one ? `${i} ${p.waiting}` : p.name.toLowerCase()}>
              <Pawn className="join-piece" color={p.color} style={at(x - w / 2, shelves[r] - h * 0.976, w, h)} />
              <Plate
                className="join-plate"
                {...(Plate === 'button' && { type: 'button', 'aria-pressed': es, 'aria-label': `${p.name}'s phone in Spanish`, onClick: () => setPhoneLang(p.name, es ? 'en' : 'es') })}
                style={at(x - pw / 2, shelves[r] + 5, pw, 44, { borderWidth: u(8.4), fontSize: u(Math.min(27, (pw - (es ? 62 : pw < 104 ? 12 : 14)) / Math.max(1, wide(text)))) })}
              >
                {es && <b>ES</b>}
                <span>{text}</span>
              </Plate>
            </div>
          );
        });
      })}
    </>
  );
}

// One phone per team: does somebody still have to scan in? picking: phones that are in, but still have to say for which team.
function whoIsMissing(spots, picking) {
  const waiting = spots.filter((s) => s.waiting).map((s) => s.name);
  if (!waiting.length) return `${spots.length === 2 ? 'Both teams are' : 'Every team is'} in. No more phones needed!`;
  if (picking > waiting.length) return `${picking} phones scanned in, but one for each team is enough.`;
  if (picking) return picking === 1 ? 'A phone is picking its team…' : `${picking} phones are picking their teams…`;
  if (waiting.length === spots.length) return 'Scan with just one phone for each team.';
  return waiting.length === 1 ? `${waiting[0]} still needs a phone.` : `${waiting.slice(0, -1).join(', ')} and ${waiting.at(-1)} still need a phone.`;
}
