/* The sums behind the sealed hub. No page code here, so the feeds, the tests and the page all use the same rules.

   A data set (market.json) looks like this:
   { generatedAt, fx: {date, EUR:1, USD, GBP, JPY},                    // units of each currency per euro
     products: [{id, game, set, name, type, lang, released, ids, urls}],
     quotes:   {productId: {market: {date, price, low, avg7, avg30}}},  // price = market price or trend
     history:  {productId: {market: [[date, price, low], ...]}},        // oldest first, low = lowest listing when known
     activity: {productId: [[date, listings, sold], ...]} }             // one row a day, sold = sold that day */

import { RULE, decide } from './rule.js';
export { RULE };

export const MARKETS = {
  tcgplayer: { name: 'TCGplayer', region: 'US', cur: 'USD' },
  cardmarket: { name: 'Cardmarket', region: 'EU', cur: 'EUR' },
  ebayuk: { name: 'eBay UK', region: 'UK', cur: 'GBP' },
  japan: { name: 'Japan shops', region: 'JP', cur: 'JPY' }
};
export const GAMES = ['Pokémon', 'One Piece', 'Riftbound', 'Magic'];

const DAY = 864e5;
const seen = new Map();
export const toDay = d => { let n = seen.get(d); if (n === undefined) seen.set(d, n = Math.round(Date.parse(d + 'T00:00:00Z') / DAY)); return n; };
export const fromDay = n => new Date(n * DAY).toISOString().slice(0, 10);
const num = x => typeof x === 'number' && isFinite(x);
const pos = x => num(x) && x > 0;
const mean = a => a.length ? a.reduce((s, x) => s + x, 0) / a.length : null;
const clamp = x => Math.max(0, Math.min(1, x));

export const convert = (v, from, to, fx) => !num(v) || !pos(fx?.[from]) || !pos(fx?.[to]) ? null : from === to ? v : v / fx[from] * fx[to];

/* ---------- prices over time ---------- */
/* the last row on or before a day, unless it is more than `slack` days older */
export const at = (rows, day, slack = 10) => {
  let lo = 0, hi = rows.length - 1, k = -1;
  while (lo <= hi) { const m = (lo + hi) >> 1; if (toDay(rows[m][0]) <= day) { k = m; lo = m + 1; } else hi = m - 1; }
  return k < 0 || day - toDay(rows[k][0]) > slack ? null : rows[k];
};
const windowed = (rows, a, b) => rows.filter(r => { const d = toDay(r[0]); return d > a && d <= b; });

export const mainMarket = (ds, id) => {
  const h = ds.history?.[id] || {}, q = ds.quotes?.[id] || {};
  const best = Object.keys(h).filter(m => MARKETS[m] && h[m].length > 1).sort((a, b) => h[b].length - h[a].length)[0];
  return best || Object.keys(MARKETS).find(m => pos(q[m]?.price)) || null;
};

export const priceStats = (ds, id, market = mainMarket(ds, id), asOf) => {
  const rows = ds.history?.[id]?.[market] || [], q = asOf ? null : ds.quotes?.[id]?.[market];
  const end = asOf ?? (rows.length ? toDay(rows.at(-1)[0]) : null);
  const last = rows.length ? at(rows, end)?.[1] ?? null : null, price = q?.price ?? last;
  const out = { market, cur: MARKETS[market]?.cur, price, chg7: null, chg30: null, chg90: null, chg365: null, avg90: null, vs90: null, high: null, low: null, vol: null };
  if (!pos(price)) return out;
  if (rows.length > 1) {
    for (const n of [7, 30, 90, 365]) { const r = at(rows, end - n, n === 7 ? 4 : 16); if (r && pos(r[1])) out['chg' + n] = (price / r[1] - 1) * 100; }
    const q3 = windowed(rows, end - 90, end).map(r => r[1]), y = windowed(rows, end - 365, end).map(r => r[1]);
    if (q3.length >= 5) { out.avg90 = mean(q3); out.vs90 = (price / out.avg90 - 1) * 100; }
    if (y.length >= 5) { out.high = Math.max(...y, price); out.low = Math.min(...y, price); }
    /* yearly volatility from weekly steps */
    const wk = []; for (let d = end; d > end - 182; d -= 7) { const r = at(rows, d, 5); if (r) wk.push(r[1]); }
    if (wk.length >= 12) { const s = wk.slice(1).map((x, i) => Math.log(wk[i] / x)), m = mean(s); out.vol = Math.sqrt(mean(s.map(x => (x - m) ** 2)) * 52) * 100; }
  }
  /* Cardmarket publishes its own averages, so a change against them is possible with no history */
  if (out.chg7 === null && pos(q?.avg7)) { out.chg7 = (price / q.avg7 - 1) * 100; out.basis7 = 'average'; }
  if (out.chg30 === null && pos(q?.avg30)) { out.chg30 = (price / q.avg30 - 1) * 100; out.basis30 = 'average'; }
  return out;
};

/* ---------- supply and demand ---------- */
export const activityStats = (ds, id, asOf) => {
  const rows = ds.activity?.[id] || [], none = { listings: null, supply30: null, soldDay: null, demand: null, stock: null };
  if (!rows.length) return none;
  const end = asOf ?? toDay(rows.at(-1)[0]), now = at(rows, end, 7);
  if (!now) return none;
  const sold = (a, b) => { const w = windowed(rows, end - a, end - b).filter(r => num(r[2])); return w.length >= (a - b) * .6 ? mean(w.map(r => r[2])) : null; };
  /* a week's average on each side, so one odd day does not set the direction */
  const lv = d => { const w = windowed(rows, d - 7, d).filter(r => num(r[1])).map(r => r[1]); return w.length ? mean(w) : null; };
  const cur = lv(end), was = lv(end - 30), recent = sold(14, 0), before = sold(56, 14), rate = sold(30, 0);
  return { listings: num(now[1]) ? now[1] : null, supply30: pos(was) && num(cur) ? (cur / was - 1) * 100 : null, soldDay: rate,
    demand: pos(before) && num(recent) ? (recent / before - 1) * 100 : null, stock: num(now[1]) && pos(rate) ? now[1] / rate : null };
};

/* ---------- call ----------
   The rule itself is in rule.js. This works out its inputs, for today or for a past day. */
/* the share of the last 13 weekly prices that differ from the week before */
const moves = (rows, end) => {
  let n = 0, changed = 0;
  for (let k = 0; k < 13; k++) { const a = at(rows, end - 7 * k, 6), b = at(rows, end - 7 * k - 7, 6); if (a && b) { n++; if (a[1] !== b[1]) changed++; } }
  return n >= 10 ? changed / n : null;
};
export const assess = (ds, id, rule = RULE, asOf) => {
  const market = mainMarket(ds, id), p = priceStats(ds, id, market, asOf), a = activityStats(ds, id, asOf), rows = ds.history?.[id]?.[market] || [];
  const end = asOf ?? (rows.length ? toDay(rows.at(-1)[0]) : null), low = asOf ? at(rows, asOf)?.[2] : ds.quotes?.[id]?.[market]?.low, product = ds.products?.find(x => x.id === id);
  const inputs = { kind: product?.kind || 'sealed', price: convert(p.price, p.cur, 'USD', ds.fx), chg30: p.basis30 ? null : p.chg30, chg90: p.chg90, lowGap: pos(low) && pos(p.price) ? (low / p.price - 1) * 100 : null,
    moves: end === null ? null : moves(rows, end), released: product?.released, asOf: end === null ? undefined : fromDay(end), supply30: a.supply30, demand: a.demand, stock: a.stock };
  const { call, score, why, reasons } = decide(inputs, rule);
  return { market, price: p, activity: a, inputs, call, why, reasons, checks: score === null || reasons.length < 4 ? null : score / 25 };
};
export const CALLS = { buy: 'Buy', sell: 'Sell', hold: 'Hold', ignore: 'Ignore', none: 'No call' };

/* ---------- arbitrage ----------
   Buy at the lowest listing in one market, sell at the market price in another, after every cost on the way. */
export const COSTS = {
  units: 6, vatBack: false,
  sell: { tcgplayer: 13.25, cardmarket: 5, ebayuk: 12.8, japan: 10 },   // % of the sale: commission plus payment
  sellFixed: { tcgplayer: .3, cardmarket: 0, ebayuk: .3, japan: 0 },    // per sale, in the market's own currency
  buy: { tcgplayer: 0, cardmarket: 1, ebayuk: 0, japan: 0 },            // % added when buying
  duty: { US: 12.5, EU: 0, UK: 2, JP: 0 },
  vat: { US: 0, EU: 21, UK: 20, JP: 10 },
  ship: { home: 12, EUUK: 35, EUUS: 75, EUJP: 85, UKUS: 70, UKJP: 85, JPUS: 80 } // euros a parcel
};
export const lane = (a, b) => a === b ? 'home' : a + b in COSTS.ship ? a + b : b + a;
export const route = (ds, id, from, to, costs = COSTS, cur = 'EUR') => {
  const q = ds.quotes?.[id] || {}, A = MARKETS[from], B = MARKETS[to], fx = ds.fx, b = q[from], s = q[to];
  if (from === to || !b || !s || !pos(s.price)) return null;
  const pay = pos(b.low) ? b.low : b.price; if (!pos(pay)) return null;
  const buy = convert(pay, A.cur, cur, fx), sale = convert(s.price, B.cur, cur, fx); if (!pos(buy) || !pos(sale)) return null;
  const abroad = A.region !== B.region, units = Math.max(1, +costs.units || 1);
  const buyFee = buy * costs.buy[from] / 100, ship = convert(+costs.ship[lane(A.region, B.region)] || 0, 'EUR', cur, fx) / units;
  const duty = abroad ? (buy + ship) * costs.duty[B.region] / 100 : 0;
  const vat = abroad && !costs.vatBack ? (buy + ship + duty) * costs.vat[B.region] / 100 : 0;
  const sellFee = sale * costs.sell[to] / 100 + convert(costs.sellFixed[to], B.cur, cur, fx);
  const landed = buy + buyFee + ship + duty + vat, net = sale - sellFee, profit = net - landed;
  const breakEven = (landed + convert(costs.sellFixed[to], B.cur, cur, fx)) / (1 - costs.sell[to] / 100);
  /* `hard` marks a route that is more likely a mismatch than a bargain. The page leaves those out until asked. */
  const flags = [], gross = (sale / buy - 1) * 100, add = (text, hard = false) => flags.push({ text, hard }), p = ds.products?.find(x => x.id === id);
  if (gross > 60) add('A gap this wide is more often a different edition, language or regional version than a bargain. Compare both listings side by side.', true);
  if (pos(b.low) && pos(b.price) && b.low < b.price * .75) add(`The lowest ${A.name} listing is ${((1 - b.low / b.price) * 100).toFixed(0)}% under the usual price there. Check it is the same product, sealed and in the right language.`, true);
  if (from === 'cardmarket' || to === 'cardmarket') add('Cardmarket can group European languages under one product, so its prices may include copies that are not English.');
  if (p?.released && Date.parse(p.released) > Date.now()) add('This is not out yet, so these are pre-order prices.');
  if (!pos(b.low)) add(`No lowest listing from ${A.name}, so this uses the market price.`);
  return { id, from, to, buy, buyFee, ship, duty, vat, landed, sale, sellFee, net, profit, roi: profit / landed * 100, gross, breakEven, flags, check: flags.some(f => f.hard), cur };
};
export const routes = (ds, id, costs, cur) => {
  const m = Object.keys(ds.quotes?.[id] || {}).filter(k => MARKETS[k]), out = [];
  for (const a of m) for (const b of m) { const r = route(ds, id, a, b, costs, cur); if (r) out.push(r); }
  return out.sort((x, y) => y.roi - x.roi);
};

/* ---------- index: the average weekly move of every product with a price in both weeks, starting at 100 ---------- */
export const index = (ds, ids, step = 7) => {
  const rows = ids.map(id => ds.history?.[id]?.[mainMarket(ds, id)] || []).filter(r => r.length > 1);
  if (!rows.length) return [];
  const end = Math.max(...rows.map(r => toDay(r.at(-1)[0]))), start = Math.min(...rows.map(r => toDay(r[0][0]))), days = [];
  for (let d = end; d >= start; d -= step) days.unshift(d);
  let v = 100; const out = [];
  days.forEach((d, i) => {
    if (i) { const m = rows.map(r => { const a = at(r, days[i - 1], step + 1), b = at(r, d, step + 1); return a && b && pos(a[1]) ? b[1] / a[1] : null; }).filter(pos); if (!m.length) { if (out.length > 1) out.push([fromDay(d), v]); return; } v *= Math.exp(mean(m.map(Math.log))); }
    out.push([fromDay(d), v]);
  });
  return out;
};

/* ---------- track record ----------
   Replays the rule week by week with only what was known that week. A call is counted when it first appears, and the same
   call on the same product is not counted again until the first has run its course. Buys, and the yardstick, are
   after selling fees. A sell shows the change in market price, which is what selling would have missed.
   The yardstick is the average result of simply holding every product over the same weeks. */
export const backtest = (ds, rule = RULE, hold = 182, costs = COSTS) => {
  const calls = [], base = [];
  for (const p of ds.products) {
    const m = mainMarket(ds, p.id), h = ds.history?.[p.id]?.[m] || [];
    if (h.length < 14) continue;
    const from = toDay(h[0][0]) + 90, to = toDay(h.at(-1)[0]);
    const net = (a, b) => ((b * (1 - costs.sell[m] / 100) - costs.sellFixed[m]) / a - 1) * 100, last = {}; let was = 'none';
    for (let d = from; d <= to; d += 7) {
      const x = assess(ds, p.id, rule, d), now = at(h, d), later = d + hold <= to ? at(h, d + hold) : null, kept = now && later ? net(now[1], later[1]) : null, ret = x.call === 'sell' && kept !== null ? (later[1] / now[1] - 1) * 100 : kept;
      if (x.call === 'none') { was = 'none'; continue; }
      if (kept !== null) base.push(kept);
      if (x.call !== was && (x.call === 'buy' || x.call === 'sell') && now && !(d - last[x.call] < hold)) last[x.call] = d, calls.push({ id: p.id, call: x.call, date: fromDay(d), checks: x.checks, entry: now[1], exit: later?.[1] ?? null, ret, cur: MARKETS[m].cur });
      was = x.call;
    }
  }
  const sum = k => { const l = calls.filter(c => c.call === k), done = l.filter(c => c.ret !== null), r = done.map(c => c.ret);
    return { count: l.length, open: l.length - done.length, done: done.length, avg: mean(r), best: r.length ? Math.max(...r) : null, worst: r.length ? Math.min(...r) : null }; };
  return { hold, calls: calls.sort((a, b) => a.date < b.date ? 1 : -1), buy: sum('buy'), sell: sum('sell'), base: mean(base), baseCount: base.length };
};
