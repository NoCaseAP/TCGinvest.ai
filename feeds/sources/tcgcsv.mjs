/* TCGplayer prices, read from TCGCSV's daily copy. No key. One request for each set we follow.
   Guidelines (tcgcsv.com/docs, read 24 Dec 2026): once a day, a named user agent, a pause between requests. */
import { getJson, pos, wait, today } from '../lib.mjs';
export const id = 'tcgcsv', name = 'TCGCSV', market = 'tcgplayer';
export const enabled = () => true;
export const run = async ({ products, fetcher, pause = 150 }) => {
  const mine = products.filter(p => p.ids.tcgplayer && p.ids.tcgGroup), groups = [...new Set(mine.map(p => p.ids.tcgCategory + '/' + p.ids.tcgGroup))], out = {}, date = today();
  for (const g of groups) {
    const d = await getJson(`https://tcgcsv.com/tcgplayer/${g}/prices`, {}, fetcher), by = new Map();
    /* a product can have several rows, one per finish. Sealed products use Normal. */
    for (const r of d.results || []) if (!by.has(r.productId) || r.subTypeName === 'Normal') by.set(r.productId, r);
    for (const p of mine) if (p.ids.tcgCategory + '/' + p.ids.tcgGroup === g) { const r = by.get(p.ids.tcgplayer), price = pos(r?.marketPrice); if (price) out[p.id] = { date, price, low: pos(r.lowPrice) }; }
    await wait(pause);
  }
  return { quotes: out };
};
