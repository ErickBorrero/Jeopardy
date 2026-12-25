// What a host remote shows while it isn't connected to the TV.
import CantReach from './CantReach.jsx';

export default function RemoteWaiting({ className, code, status, reclaim }) {
  return (
    <div className={className}>
      <div className="phone-code">Host remote · game {code}</div>
      {status === 'replaced' ? (
        <>
          <p className="phone-msg">The host remote is open in another tab or window on this phone, so this one stepped aside.</p>
          <button className="btn primary remote-big" onClick={reclaim}>
            Use this tab instead
          </button>
        </>
      ) : (
        <>
          <p className="phone-msg">{status === 'missing' ? "Can't find this game. Turn on phones on the TV." : 'Connecting to the TV…'}</p>
          {status === 'connecting' && <CantReach />}
        </>
      )}
    </div>
  );
}
