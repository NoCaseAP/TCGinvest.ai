import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../../sealed/engine.js';
import { demo } from '../../sealed/demo.js';

const near = (a, b, e = .01) => assert.ok(Math.abs(a - b) < e, `${a} is not near ${b}`);
const fx = { EUR: 1, USD: 1.2, GBP: .8, JPY: 160 };

test('currency goes through the euro', () => { near(E.convert(120, 'USD', 'GBP', fx), 80); assert.equal(E.convert(1, 'USD', 'XXX', fx), null); });

test('a route adds every cost by hand', () => {
  const ds = { fx, quotes: { a: { cardmarket: { price: 110, low: 100 }, tcgplayer: { price: 240, low: 230 } } } };
  const c = structuredClone(E.COSTS); c.units = 5;
  const r = E.route(ds, 'a', 'cardmarket', 'tcgplayer', c, 'EUR');
  /* 100 + 1 buying fee + 15 shipping + 12.5% duty on 115; sale 200 less 13.25% and $0.30 */
  near(r.landed, 100 + 1 + 15 + 14.375); near(r.net, 200 - 26.5 - .25); near(r.profit, 173.25 - 130.375); near(r.roi, 42.875 / 130.375 * 100);
  /* selling at the break-even price leaves nothing */
  const q = structuredClone(ds); q.quotes.a.tcgplayer.price = r.breakEven * 1.2; near(E.route(q, 'a', 'cardmarket', 'tcgplayer', c, 'EUR').profit, 0, .001);
});
test('import VAT is left out when it can be claimed back', () => {
  const ds = { fx, quotes: { a: { cardmarket: { price: 300 }, tcgplayer: { price: 240, low: 120 } } } }, c = structuredClone(E.COSTS);
  assert.ok(E.route(ds, 'a', 'tcgplayer', 'cardmarket', c).vat > 20); c.vatBack = true; assert.equal(E.route(ds, 'a', 'tcgplayer', 'cardmarket', c).vat, 0);
});
test('every pair of regions has a shipping price', () => {
  for (const a of ['US', 'EU', 'UK', 'JP']) for (const b of ['US', 'EU', 'UK', 'JP']) assert.ok(E.lane(a, b) in E.COSTS.ship, a + b);
});

const series = (n, f) => Array.from({ length: n }, (_, i) => [E.fromDay(20000 + i), ...f(i)]);
const one = (price, act) => ({ fx, products: [{ id: 'a' }], quotes: {}, history: { a: { tcgplayer: series(200, i => [price(i)]) } }, activity: act ? { a: series(200, act) } : {} });

test('changes compare with the right day', () => { const p = E.priceStats(one(i => 100 + i), 'a'); near(p.price, 299); near(p.chg30, (299 / 269 - 1) * 100); near(p.chg7, (299 / 292 - 1) * 100); });
/* a product a year old, with one price and one lowest listing a day */
const sold = (price, gap, act) => { const ds = one(price, act), h = ds.history.a.tcgplayer; h.forEach(r => r.push(r[1] * (1 + gap))); const l = h.at(-1); ds.quotes.a = { tcgplayer: { date: l[0], price: l[1], low: l[2] } }; ds.products[0].released = E.fromDay(20000 - 200); return ds; };
const up = i => 100 * 1.001 ** i, down = i => 200 * .998 ** i;
test('no call without the lowest listing', () => { const a = E.assess(one(up), 'a'); assert.equal(a.call, 'none'); assert.equal(a.checks, null); });
test('a steady rise near the market price gives a buy', () => { const a = E.assess(sold(up, -.02), 'a'); assert.equal(a.call, 'buy'); assert.equal(a.checks, 4); });
test('a long fall with undercutting gives a sell', () => assert.equal(E.assess(sold(down, -.1), 'a').call, 'sell'));
test('a price that hardly moves is ignored', () => assert.equal(E.assess(sold(() => 100, 0), 'a').call, 'ignore'));
test('rising listings turn a buy into a hold', () => assert.equal(E.assess(sold(up, -.02, i => [40 + i, 4]), 'a').call, 'hold'));
test('the $50 floor is in dollars whatever the market', () => { const ds = sold(i => 45 * 1.001 ** i, -.02); assert.equal(E.assess(ds, 'a').call, 'buy'); ds.fx.USD = .8; assert.equal(E.assess({ ...ds, history: { a: { cardmarket: ds.history.a.tcgplayer } }, quotes: { a: { cardmarket: ds.quotes.a.tcgplayer } } }, 'a').call, 'ignore'); ds.fx.USD = 1.2; });
test('a past date never sees later data', () => {
  const full = demo(), id = full.products[0].id, day = E.toDay(full.history[id].tcgplayer.at(-1)[0]) - 120, cut = structuredClone(full);
  for (const m in cut.history[id]) cut.history[id][m] = cut.history[id][m].filter(r => E.toDay(r[0]) <= day); cut.activity[id] = cut.activity[id].filter(r => E.toDay(r[0]) <= day);
  const a = E.assess(full, id, E.RULE, day), b = E.assess(cut, id, E.RULE, day); assert.equal(a.call, b.call); assert.deepEqual(a.reasons, b.reasons); assert.notEqual(a.call, 'none');
});
test('the index follows an equal weighting', () => { const ds = one(i => 100 * 1.001 ** i); near(E.index(ds, ['a']).at(-1)[1], 100 * 1.001 ** (7 * 28), .5); });
test('the track record compares with holding everything', () => { const b = E.backtest(demo()); assert.ok(b.buy.count > 5 && b.baseCount > 100); console.log(JSON.stringify({ buy: b.buy, sell: b.sell, base: b.base })); });
test('demo shows every kind of call', () => { const d = demo(), c = {}; for (const p of d.products) { const x = E.assess(d, p.id).call; c[x] = (c[x] || 0) + 1; } console.log(c); assert.ok(c.buy && c.sell && c.hold && c.ignore); });
