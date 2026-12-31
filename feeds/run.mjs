/* The daily feed: reads every connected source and writes one market.json for the sealed hub.
   node feeds/run.mjs [file]     the file is read first, so its history is kept, then replaced */
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { addRow, sane, thin, today } from './lib.mjs';
import { RULE, assess } from '../sealed/engine.js';
import { rates } from './sources/fx.mjs';
import * as tcgcsv from './sources/tcgcsv.mjs';
import * as cardmarket from './sources/cardmarket.mjs';
import * as tcggraph from './sources/tcggraph.mjs';
import * as ebay from './sources/ebay.mjs';
import * as csv from './sources/csv.mjs';

export const update = async (old, { products, env = {}, fetcher = fetch, sources = [tcgcsv, cardmarket, tcggraph, ebay, csv], log = console.log, pause }) => {
  const ds = { version: 1, generatedAt: '', fx: null, sources: [], quotes: {}, history: {}, activity: {}, state: {}, ...structuredClone(old || {}) }, state = ds.state, held = state.held ??= {}, ids = new Set(products.map(p => p.id));
  ds.products = products.map(({ ebay, ...p }) => p); let any = false; const status = [];
  for (const k of ['quotes', 'history', 'activity']) for (const id in ds[k]) if (!ids.has(id)) delete ds[k][id];
  try { ds.fx = await rates(fetcher); } catch (e) { log(`Exchange rates: ${e.message}`); if (!ds.fx) throw new Error('No exchange rates, and none saved from before'); }
  const quote = (id, m, q) => { const prev = ds.quotes[id]?.[m], h = id + '/' + m;
    if (prev && q.date < prev.date) return false;
    if (!sane(prev?.price, q.price, held[h])) { held[h] = q.price; log(`Held back ${h}: ${prev.price} to ${q.price}`); return false; } delete held[h];
    (ds.quotes[id] ??= {})[m] = Object.fromEntries(Object.entries(q).filter(([, v]) => v !== null && v !== undefined)); addRow((ds.history[id] ??= {})[m] ??= [], [q.date, q.price, ...(q.low ? [q.low] : [])]); return any = true; };
  const count = (id, date, listings, sold) => { const rows = ds.activity[id] ??= [], r = rows.find(x => x[0] === date) || [date, null, null]; if (listings !== null && listings !== undefined) r[1] = listings; if (sold !== null && sold !== undefined) r[2] = sold; addRow(rows, r); any = true; };
  const paid = tcggraph.enabled(env);
  for (const s of sources) {
    if (!s.enabled(env) || paid && (s.id === 'tcgcsv' || s.id === 'cardmarket')) continue;
    try {
      const r = await s.run({ products, env, state, fetcher, pause }), seen = new Set();
      for (const [id, q] of Object.entries(r.quotes || {})) if (quote(id, s.market, q)) seen.add(id);
      for (const m in r.byMarket || {}) for (const [id, q] of Object.entries(r.byMarket[m])) if (quote(id, m, q)) seen.add(id);
      for (const id in r.history || {}) for (const m in r.history[id]) for (const row of r.history[id][m]) addRow((ds.history[id] ??= {})[m] ??= [], row);
      for (const [id, n] of Object.entries(r.listings || {})) { count(id, today(), n, null); seen.add(id); }
      for (const x of (r.rows || []).sort((a, b) => a.date < b.date ? -1 : 1)) { if (x.price) { addRow((ds.history[x.id] ??= {})[x.market] ??= [], [x.date, x.price, ...(x.low ? [x.low] : [])]); const p = ds.quotes[x.id]?.[x.market]; if (!p || x.date >= p.date) (ds.quotes[x.id] ??= {})[x.market] = { date: x.date, price: x.price, ...(x.low ? { low: x.low } : {}) }; } if (x.listings !== null || x.sold !== null) count(x.id, x.date, x.listings, x.sold); any = true; seen.add(x.id); }
      (r.errors || []).forEach(e => log(`${s.name}: ${e}`));
      if (s.id !== 'csv' || r.rows.length) status.push({ id: s.id, ok: seen.size > 0, at: today(), products: seen.size, ...(seen.size ? {} : { error: 'No prices matched' }) });
      log(`${s.name}: ${seen.size} products`);
    } catch (e) { log(`${s.name} failed: ${e.message}`); status.push({ id: s.id, ok: false, at: today(), products: 0, error: 'Could not be read' }); }
  }
  if (!any) throw new Error('No source gave any figures, so the old file is kept');
  for (const id in ds.history) for (const m in ds.history[id]) ds.history[id][m] = thin(ds.history[id][m]);
  ds.sources = status; ds.generatedAt = new Date().toISOString(); return ds;
};

/* one product a line, so the file is easy to read and to compare from day to day */
export const print = d => { const o = v => '{\n' + Object.entries(v).map(([k, x]) => `${JSON.stringify(k)}:${JSON.stringify(x)}`).join(',\n') + '\n}';
  return `{"version":${d.version},"generatedAt":${JSON.stringify(d.generatedAt)},"fx":${JSON.stringify(d.fx)},"sources":${JSON.stringify(d.sources)},\n"products":[\n${d.products.map(p => JSON.stringify(p)).join(',\n')}\n],\n"quotes":${o(d.quotes)},\n"history":${o(d.history)},\n"activity":${o(d.activity)},\n"state":${JSON.stringify(d.state)}}\n`; };

/* what the rule said today and the figures it saw, so the calls can be judged later */
export const calls = d => ({ date: d.generatedAt.slice(0, 10), rule: RULE.version, calls: Object.fromEntries(d.products.map(p => { const { call, checks, inputs } = assess(d, p.id); return [p.id, { call, checks, inputs }]; })) });

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const file = resolve(process.argv[2] || fileURLToPath(new URL('../sealed/data/market.json', import.meta.url)));
  const { products } = JSON.parse(await readFile(new URL('./catalogue.json', import.meta.url), 'utf8'));
  /* a missing file means a fresh start, but a damaged one stops here, so its history is never written over */
  const old = await readFile(file, 'utf8').then(JSON.parse, e => { if (e.code === 'ENOENT') return null; throw e; });
  const d = await update(old, { products, env: process.env }); await mkdir(dirname(file), { recursive: true }); await writeFile(file, print(d)); console.log(`Saved ${file}`);
  const c = calls(d), log = resolve(dirname(file), 'calls', c.date + '.json'); await mkdir(dirname(log), { recursive: true });
  /* the first calls of a day stand: a second run never writes over them */
  await writeFile(log, JSON.stringify(c) + '\n', { flag: 'wx' }).then(() => console.log(`Saved ${log}`), e => { if (e.code !== 'EEXIST') throw e; });
}
