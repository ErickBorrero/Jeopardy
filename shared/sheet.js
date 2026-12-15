// Reading tabs of the Google Sheet (the link is in shared/config.json -> "sheetUrl").
import { parseCsv } from './csv.js';

// Accepts any of these and returns a URL that serves CSV:
//   - "Publish to web" CSV link:  https://docs.google.com/spreadsheets/d/e/2PACX-.../pub?output=csv
//   - "Publish to web" page link: https://docs.google.com/spreadsheets/d/e/2PACX-.../pubhtml
//   - normal share/edit link:     https://docs.google.com/spreadsheets/d/<ID>/edit#gid=0
//     (the sheet must be shared as "Anyone with the link can view")
export function toCsvUrl(url) {
  const u = new URL(url.trim(), globalThis.location?.href);
  if (u.hostname !== 'docs.google.com') return u.toString();

  const published = u.pathname.match(/\/spreadsheets\/d\/e\/([^/]+)/);
  if (published) {
    const out = new URL(`https://docs.google.com/spreadsheets/d/e/${published[1]}/pub`);
    const gid = u.searchParams.get('gid') ?? u.hash.match(/gid=(\d+)/)?.[1];
    if (gid) out.searchParams.set('gid', gid);
    out.searchParams.set('single', 'true');
    out.searchParams.set('output', 'csv');
    return out.toString();
  }

  const shared = u.pathname.match(/\/spreadsheets\/d\/([^/]+)/);
  if (shared) {
    const out = new URL(`https://docs.google.com/spreadsheets/d/${shared[1]}/gviz/tq`);
    out.searchParams.set('tqx', 'out:csv');
    out.searchParams.set('headers', '1');
    const gid = u.searchParams.get('gid') ?? u.hash.match(/gid=(\d+)/)?.[1];
    if (gid) out.searchParams.set('gid', gid);
    return out.toString();
  }

  return u.toString();
}

// The spreadsheet ID from a normal share/edit link (not a "Publish to web" link).
export function spreadsheetId(url) {
  try {
    const m = new URL(url.trim()).pathname.match(/\/spreadsheets\/d\/(?!e\/)([^/]+)/);
    return m ? m[1] : null;
  } catch {
    return null;
  }
}

// CSV link for one tab, picked by its name.
export function tabCsvUrl(id, tabName) {
  const out = new URL(`https://docs.google.com/spreadsheets/d/${id}/gviz/tq`);
  out.searchParams.set('tqx', 'out:csv');
  out.searchParams.set('headers', '1');
  out.searchParams.set('sheet', tabName);
  return out.toString();
}

export async function fetchCsv(csvUrl) {
  const res = await fetch(csvUrl, { cache: 'no-store' });
  if (!res.ok) throw new Error(`Google returned ${res.status}. Check that the sheet is shared or published.`);
  const text = await res.text();
  if (/^\s*<(!doctype|html)/i.test(text)) {
    throw new Error('Got a web page instead of CSV. Share the sheet as "Anyone with the link can view", or publish it to the web.');
  }
  return parseCsv(text);
}
