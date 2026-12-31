/* TCGGraph: Cardmarket and TCGplayer prices from one paid key, with daily history from 26 October 2025.
   Off until TCGGRAPH_KEY is set. When it is on, its prices replace the two free feeds, because its terms
   allow showing prices inside a product. Field names follow its docs, read 24 Dec 2026.
   Cost: 1 credit a product each day, and 6 once for each product's history. */
import { getJson, pos, wait } from '../lib.mjs';
export const id = 'tcggraph', name = 'TCGGraph';
export const enabled = env => !!env.TCGGRAPH_KEY;
const API = 'https://api.tcggraph.com/v1/sealed/';
export const run = async ({ products, env, state, fetcher, pause = 250 }) => {
  const o = { headers: { Authorization: `Bearer ${env.TCGGRAPH_KEY}` } }, quotes = { tcgplayer: {}, cardmarket: {} }, history = {}, done = state.tcggraphHistory ??= {};
  for (const p of products) {
    const key = p.ids.tcgplayer ? 'sealed_tcg_' + p.ids.tcgplayer : p.ids.cardmarket ? 'sealed_cm_' + p.ids.cardmarket : null; if (!key) continue;
    let d; try { d = (await getJson(API + key, o, fetcher)).data; } catch (e) { if (/ 404$/.test(e.message)) continue; throw e; }
    for (const q of d.prices || []) if (quotes[q.source]) { const price = pos(q.trend) ?? pos(q.market); if (price) quotes[q.source][p.id] = { date: String(q.updatedAt).slice(0, 10), price, low: pos(q.low), avg7: pos(q.avg7), avg30: pos(q.avg30) }; }
    if (!done[p.id]) {
      for (const m of ['tcgplayer', 'cardmarket']) { const x = (d.prices || []).some(q => q.source === m) && await getJson(`${API}${key}/history?source=${m}&from=2025-10-26`, o, fetcher); if (x) (history[p.id] ??= {})[m] = (x.data.points || []).filter(r => pos(r.market)).map(r => [r.day, r.market, ...(pos(r.low) ? [r.low] : [])]); }
      done[p.id] = 1;
    }
    await wait(pause);
  }
  return { byMarket: quotes, history };
};
