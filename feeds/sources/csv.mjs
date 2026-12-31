/* Any other figures, from CSV files in feeds/csv. Columns: date, product, market, price, low, listings, sold.
   product is the id in feeds/catalogue.json. Leave a cell empty when there is no figure. */
import { readdir, readFile } from 'node:fs/promises';
import { pos } from '../lib.mjs';
export const id = 'csv', name = 'CSV files';
export const enabled = () => true;
const dir = new URL('../csv/', import.meta.url), MARKETS = ['tcgplayer', 'cardmarket', 'ebayuk', 'japan'];
export const parse = (text, products) => {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter(l => l.trim()), head = lines[0].split(',').map(h => h.trim().toLowerCase()), ids = new Set(products.map(p => p.id)), rows = [], errors = [];
  lines.slice(1).forEach((l, i) => { const c = l.split(',').map(x => x.trim()), v = k => c[head.indexOf(k)] ?? '', n = k => v(k) === '' ? null : +v(k);
    const r = { date: v('date'), id: v('product'), market: v('market'), price: pos(n('price')), low: pos(n('low')), listings: n('listings'), sold: n('sold') };
    const bad = !/^\d{4}-\d\d-\d\d$/.test(r.date) ? 'the date' : !ids.has(r.id) ? 'the product id' : r.market && !MARKETS.includes(r.market) ? 'the market' : r.price && !r.market ? 'the market' : [r.listings, r.sold].some(x => x !== null && !(x >= 0)) ? 'a count' : '';
    bad ? errors.push(`line ${i + 2}: check ${bad}`) : rows.push(r); });
  return { rows, errors };
};
export const run = async ({ products }) => {
  const rows = [], errors = [];
  for (const f of await readdir(dir).catch(() => [])) if (f.endsWith('.csv')) { const r = parse(await readFile(new URL(f, dir), 'utf8'), products); rows.push(...r.rows); errors.push(...r.errors.map(e => `${f} ${e}`)); }
  return { rows, errors };
};
