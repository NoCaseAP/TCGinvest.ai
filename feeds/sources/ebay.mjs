/* eBay: how many copies are listed in the UK today, and the lowest price. That count is our supply figure.
   Off until EBAY_ID and EBAY_SECRET (a production keyset from developer.ebay.com) are set.
   eBay does not share sold items through this API, so sales have to come from a CSV file. */
import { getJson, pos, today, wait } from '../lib.mjs';
export const id = 'ebay', name = 'eBay Browse', market = 'ebayuk';
export const enabled = env => !!(env.EBAY_ID && env.EBAY_SECRET);
const skip = /\b(empty|proxy|repack|code card|damaged|opened|display only|acrylic|case only)\b/i;
const mid = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : null; };
export const run = async ({ products, env, fetcher, pause = 200 }) => {
  const t = await getJson('https://api.ebay.com/identity/v1/oauth2/token', { method: 'POST', headers: { Authorization: 'Basic ' + Buffer.from(`${env.EBAY_ID}:${env.EBAY_SECRET}`).toString('base64'), 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'grant_type=client_credentials&scope=' + encodeURIComponent('https://api.ebay.com/oauth/api_scope') }, fetcher);
  const quotes = {}, listings = {}, date = today();
  for (const p of products) {
    const q = new URLSearchParams({ q: p.ids.ebay || `${p.game} ${p.name}`, limit: '100', filter: 'buyingOptions:{FIXED_PRICE},itemLocationCountry:GB,conditions:{NEW}' });
    const d = await getJson('https://api.ebay.com/buy/browse/v1/item_summary/search?' + q, { headers: { Authorization: `Bearer ${t.access_token}`, 'X-EBAY-C-MARKETPLACE-ID': 'EBAY_GB' } }, fetcher);
    if (typeof d.total === 'number') listings[p.id] = d.total;
    /* asking prices run high, so the usual price is the middle one, and listings far from it are other products */
    const all = (d.itemSummaries || []).filter(i => !skip.test(i.title || '') && i.price?.currency === 'GBP').map(i => +i.price.value).filter(pos), m = mid(all), near = m ? all.filter(x => x > m * .6 && x < m * 1.6) : [];
    if (near.length >= 5) quotes[p.id] = { date, price: mid(near), low: Math.min(...near) };
    await wait(pause);
  }
  return { quotes, listings };
};
