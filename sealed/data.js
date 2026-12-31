/* Loads the market data. Three sources, in this order:
   1. sealed/data/market.json, published with the site
   2. REMOTE, the copy the daily feed writes, used only when it is newer
   3. a CSV the reader pastes in, which stays in their browser */
import { GAMES, MARKETS } from './engine.js';

/* the daily feed saves here, on the market-data branch, so an update does not need the website to be published again */
export const REMOTE = 'https://raw.githubusercontent.com/nocaseap/tcginvest.ai/market-data/market.json';

const good = d => d && typeof d === 'object' && Array.isArray(d.products) && d.fx && d.quotes;
const read = async (url, ms) => { try { const r = await fetch(url, { cache: 'no-cache', signal: AbortSignal.timeout(ms) }); if (!r.ok) return null; const d = await r.json(); return good(d) ? { history: {}, activity: {}, sources: [], ...d } : null; } catch { return null; } };
export const load = async onNewer => {
  const own = await read(new URL('./data/market.json', import.meta.url), 15000);
  if (location.protocol.startsWith('http') && /(^|\.)(tcginvest\.ai|netlify\.app)$/.test(location.hostname)) read(REMOTE, 15000).then(d => { if (d && (!own || d.generatedAt > own.generatedAt)) onNewer(d); });
  return own;
};

/* one line of CSV, with quoted commas */
const cells = l => { const out = []; let c = '', q = false; for (let i = 0; i < l.length; i++) { const x = l[i]; if (q) { if (x === '"' && l[i + 1] === '"') { c += '"'; i++; } else if (x === '"') q = false; else c += x; } else if (x === '"') q = true; else if (x === ',' || x === ';' || x === '\t') { out.push(c.trim()); c = ''; } else c += x; } return [...out, c.trim()]; };
export const COLUMNS = ['date', 'product', 'game', 'type', 'market', 'price', 'low', 'listings', 'sold'];
const need = ['date', 'product', 'market', 'price'];
export const fromCsv = (text, fx) => {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter(l => l.trim()), errors = [];
  if (!lines.length) return { errors: ['There is nothing to read yet'] };
  const head = cells(lines[0]).map(h => h.toLowerCase()), miss = need.filter(c => !head.includes(c));
  if (miss.length) return { errors: [`The first line must name the columns. Missing: ${miss.join(', ')}`] };
  const names = {}; for (const k in MARKETS) { names[k] = k; names[MARKETS[k].name.toLowerCase()] = k; } names['ebay uk'] = 'ebayuk'; names['ebay'] = 'ebayuk';
  const ds = { mine: true, generatedAt: new Date().toISOString(), fx, products: [], quotes: {}, history: {}, activity: {}, sources: [] }, by = new Map(), act = {}; let rows = 0;
  lines.slice(1).forEach((l, i) => {
    const c = cells(l), v = k => c[head.indexOf(k)] ?? '', n = k => { const s = v(k).replace(/[^0-9.\-]/g, ''); return s === '' ? null : +s; }, bad = m => errors.length < 6 && errors.push(`Line ${i + 2}: ${m}`);
    const m = names[v('market').toLowerCase()], price = n('price'), date = v('date');
    if (!/^\d{4}-\d\d-\d\d$/.test(date) || isNaN(Date.parse(date))) return bad('the date must look like 2026-12-24');
    if (!v('product')) return bad('there is no product name'); if (!m) return bad(`“${v('market')}” is not one of tcgplayer, cardmarket, ebayuk or japan`); if (!(price > 0)) return bad('the price must be a number above zero');
    let id = by.get(v('product').toLowerCase());
    if (!id) { id = 'mine-' + (by.size + 1); by.set(v('product').toLowerCase(), id); const g = GAMES.find(x => x.toLowerCase().replace('é', 'e') === v('game').toLowerCase().replace('é', 'e'));
      ds.products.push({ id, name: v('product'), set: v('product'), game: g || v('game') || 'Other', type: v('type') || 'Sealed', lang: '', released: null, ids: {}, urls: {} }); ds.quotes[id] = {}; ds.history[id] = {}; act[id] = {}; }
    (ds.history[id][m] ??= []).push([date, price, ...(n('low') > 0 ? [n('low')] : [])]); const q = ds.quotes[id][m]; if (!q || date >= q.date) ds.quotes[id][m] = { date, price, low: n('low') };
    if (n('listings') !== null || n('sold') !== null) { const a = act[id][date] ??= [date, null, null]; if (n('listings') !== null) a[1] = (a[1] || 0) + n('listings'); if (n('sold') !== null) a[2] = (a[2] || 0) + n('sold'); }
    rows++;
  });
  const sort = (a, b) => a[0] < b[0] ? -1 : 1; for (const id in ds.history) { for (const m in ds.history[id]) ds.history[id][m] = [...new Map(ds.history[id][m].map(r => [r[0], r])).values()].sort(sort); const a = Object.values(act[id]).sort(sort); if (a.length) ds.activity[id] = a; }
  return { ds: rows ? ds : null, rows, errors };
};
