// On a phone that has been trying to reach the TV for a while: what to do about it.
import { useEffect, useState } from 'react';
import { PHONE_TEXT } from '../phones/spanish.jsx';

const AFTER = 12000; // ms. One try can take 10 seconds.

// Newer phones don't let a browser talk to the other devices in the house until somebody allows it in the phone's
// settings, and nothing says so: the TV just can't be reached. (Messages that go through a relay aren't stopped.)
//   Android 17 and newer: any browser, "Nearby devices". https://developer.android.com/privacy-and-security/local-network-permission
//   iPhone: any browser but Safari, "Local Network". https://support.apple.com/en-us/102229
// Returns { kind: 'android' | 'iphone' | null, browser }.
export async function whoToAllow() {
  const { userAgent: ua, userAgentData: more } = navigator;
  const iphone = Object.entries({ CriOS: 'Chrome', EdgiOS: 'Edge', FxiOS: 'Firefox', GSA: 'Google' }).find(([mark]) => ua.includes(`${mark}/`));
  if (iphone) return { kind: 'iphone', browser: iphone[1] };
  if (!/Android/.test(ua)) return { kind: null };
  const firefox = ua.includes('Firefox/');
  // Chrome and its family always say "Android 10" here. They only tell the real number when they're asked for it.
  const version = firefox ? ua.match(/Android (\d+)/)?.[1] : await more?.getHighEntropyValues?.(['platformVersion']).then((v) => v.platformVersion, () => null);
  if (parseInt(version, 10) < 17) return { kind: null };
  const brand = more?.brands?.map((b) => b.brand).find((b) => !/Chromium|Not.?A.?Brand|^\W/i.test(b));
  return { kind: 'android', browser: firefox ? 'Firefox' : brand?.replace(/^(Google|Microsoft) /, '') ?? 'Chrome' };
}

export default function CantReach({ es = false }) {
  const [allow, setAllow] = useState(null);
  useEffect(() => {
    let on = true;
    const timer = setTimeout(() => whoToAllow().then((a) => on && setAllow(a)), AFTER);
    return () => {
      on = false;
      clearTimeout(timer);
    };
  }, []);
  if (!allow) return null;
  const t = PHONE_TEXT[es ? 'es' : 'en'];
  return (
    <div className="cant-reach">
      <strong>{t.cantReach}</strong>
      <ol>
        {allow.kind && <li>{(allow.kind === 'android' ? t.allowAndroid : t.allowIphone)(allow.browser)}</li>}
        <li>{t.sameWifi}</li>
        <li>{t.otherWay}</li>
      </ol>
    </div>
  );
}
