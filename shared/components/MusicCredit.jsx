// 🎵 Music credits, on a game's start screen. Some songs are free to use as long as the game says whose they are.
// lines: "musicCredit" from the game's config.json.
export default function MusicCredit({ lines }) {
  const all = [lines].flat().filter(Boolean);
  if (!all.length) return null;
  return (
    <details className="music-credit">
      <summary>🎵 Music credits</summary>
      {all.map((line) => (
        <p key={line}>{line}</p>
      ))}
    </details>
  );
}
