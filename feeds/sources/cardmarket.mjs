/* Cardmarket prices, read from the price guide file it publishes for download each day. No key.
   One file for each game: 1 Magic, 6 Pokémon, 18 One Piece, 22 Riftbound. Prices are in euros. */
import { getJson, pos } from '../lib.mjs';
export const id = 'cardmarket', name = 'Cardmarket price guide', market = 'cardmarket';
export const GAME = { 'Magic': 1, 'Pokémon': 6, 'One Piece': 18, 'Riftbound': 22 };
export const enabled = () => true;
export const run = async ({ products, fetcher }) => {
  const out = {}, mine = products.filter(p => p.ids.cardmarket && GAME[p.game]);
  for (const g of new Set(mine.map(p => p.game))) {
    const d = await getJson(`https://downloads.s3.cardmarket.com/productCatalog/priceGuide/price_guide_${GAME[g]}.json`, {}, fetcher), date = String(d.createdAt).slice(0, 10), by = new Map((d.priceGuides || []).map(r => [r.idProduct, r]));
    if (!/^\d{4}-\d\d-\d\d$/.test(date)) throw new Error('The price guide has no date');
    for (const p of mine) if (p.game === g) { const r = by.get(p.ids.cardmarket), price = pos(r?.trend) ?? pos(r?.avg30); if (price) out[p.id] = { date, price, low: pos(r.low), avg7: pos(r.avg7), avg30: pos(r.avg30) }; }
  }
  return { quotes: out };
};
