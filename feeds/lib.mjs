/* Small helpers shared by the feeds. No packages needed, only Node 20 or newer. */
export const AGENT = 'sealed-hub-feed/1.0';
export const wait = ms => new Promise(r => setTimeout(r, ms));
export const today = () => new Date().toISOString().slice(0, 10);
export const pos = x => typeof x === 'number' && isFinite(x) && x > 0 ? x : null;

/* fetch JSON, with three tries for a busy server or a dropped connection */
export const getJson = async (url, options = {}, fetcher = fetch) => {
  let last;
  for (let i = 0; i < 3; i++) {
    if (i) await wait(1500 * i);
    try {
      const r = await fetcher(url, { ...options, headers: { 'User-Agent': AGENT, Accept: 'application/json', ...options.headers }, signal: AbortSignal.timeout(120000) });
      if (r.ok) return await r.json();
      last = new Error(`${new URL(url).host} answered ${r.status}`);
      if (r.status < 500 && r.status !== 429) throw Object.assign(last, { stop: true });
    } catch (e) { if (e.stop) throw e; last = e; }
  }
  throw last;
};

/* A new price far away from the last one is more likely a mismatch than a real move, so it is held back once.
   If the next day agrees with it, it is let through. */
export const sane = (old, next, held) => !old || next < old * 3 && next > old / 3 || held && Math.abs(next / held - 1) < .25;

export const addRow = (rows, row) => { const i = rows.findIndex(r => r[0] === row[0]); if (i >= 0) rows[i] = row; else { rows.push(row); rows.sort((a, b) => a[0] < b[0] ? -1 : 1); } return rows; };

/* keep every day for 200 days, then one a week, so the file stays small enough for a phone */
export const thin = (rows, end = today()) => {
  const e = Date.parse(end), weeks = new Set();
  return rows.filter(r => { const age = (e - Date.parse(r[0])) / 864e5; if (age <= 200) return true; const w = Math.floor(Date.parse(r[0]) / 6048e5); if (weeks.has(w)) return false; weeks.add(w); return true; });
};
