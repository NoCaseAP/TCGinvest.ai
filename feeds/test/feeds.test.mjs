import test from 'node:test';
import assert from 'node:assert/strict';
import { update, print, calls } from '../run.mjs';
import { thin, sane, addRow, today } from '../lib.mjs';
import { parse } from '../sources/csv.mjs';
import { fromCsv } from '../../sealed/data.js';

const products = [{ id: 'box', game: 'One Piece', name: 'Test Booster Box', set: 'Test', type: 'Booster box', ids: { tcgplayer: 10, tcgCategory: 68, tcgGroup: 5, cardmarket: 20 } }];
const fake = over => async url => { const u = String(url), body = Object.entries({
  frankfurter: { date: '2026-12-24', rates: { USD: 1.14, GBP: .87, JPY: 178 } },
  'tcgcsv.com': { results: [{ productId: 10, subTypeName: 'Normal', marketPrice: 200, lowPrice: 190 }, { productId: 10, subTypeName: 'Foil', marketPrice: 900, lowPrice: 800 }] },
  'cardmarket.com': { createdAt: '2026-12-24T02:00:00+0100', priceGuides: [{ idProduct: 20, trend: 150, low: 140, avg7: 148, avg30: 145 }] }, ...over }).find(([k]) => u.includes(k))?.[1];
  return body ? new Response(JSON.stringify(body)) : new Response('', { status: 404 }); };
const go = (old, o = {}) => update(old, { products, fetcher: fake(o.over), env: o.env, log: () => {}, pause: 0 });

test('both free feeds land in one file', async () => { const d = await go(null); assert.equal(d.quotes.box.tcgplayer.price, 200); assert.deepEqual(d.quotes.box.cardmarket, { date: '2026-12-24', price: 150, low: 140, avg7: 148, avg30: 145 }); assert.ok(d.sources.every(s => s.ok)); assert.deepEqual(JSON.parse(print(d)).quotes, d.quotes); });
test('a source that fails keeps its old price', async () => { const a = await go(null), b = await go(a, { over: { 'cardmarket.com': { priceGuides: [] } } }); assert.equal(b.quotes.box.cardmarket.price, 150); assert.equal(b.sources.find(s => s.id === 'cardmarket').ok, false); });
test('nothing is saved when every source fails', async () => { await assert.rejects(go(null, { over: { 'tcgcsv.com': { results: [] }, 'cardmarket.com': { priceGuides: [] } } })); });
test('a wild price is held back once, then believed', async () => { const wild = { 'cardmarket.com': { createdAt: '2026-12-25T02:00:00+0100', priceGuides: [{ idProduct: 20, trend: 900 }] } }; const a = await go(null), b = await go(a, { over: wild }), c = await go(b, { over: wild }); assert.equal(b.quotes.box.cardmarket.price, 150); assert.equal(c.quotes.box.cardmarket.price, 900); });
test('running twice in a day adds one row', async () => { const b = await go(await go(null)); assert.equal(b.history.box.tcgplayer.length, 1); });
test('a TCGGraph key replaces the free feeds and brings history', async () => {
  const d = await go(null, { env: { TCGGRAPH_KEY: 'x' }, over: { '/history': { data: { points: [{ day: '2026-11-01', market: 180, low: 170 }] } }, 'api.tcggraph.com': { data: { prices: [{ source: 'tcgplayer', market: 210, low: 200, updatedAt: '2026-12-24T01:00:00Z' }] } } } });
  assert.equal(d.quotes.box.tcgplayer.price, 210); assert.deepEqual(d.history.box.tcgplayer, [['2026-11-01', 180, 170], ['2026-12-24', 210, 200]]); assert.deepEqual(d.sources.map(s => s.id), ['tcggraph']);
});
test('eBay gives the listing count and ignores other products', async () => {
  const items = [100, 105, 110, 115, 120, 9, 600].map(v => ({ title: 'Test Booster Box', price: { currency: 'GBP', value: String(v) } }));
  const d = await go(null, { env: { EBAY_ID: 'a', EBAY_SECRET: 'b' }, over: { oauth2: { access_token: 't' }, item_summary: { total: 42, itemSummaries: items } } });
  assert.deepEqual(d.activity.box, [[today(), 42, null]]); assert.equal(d.quotes.box.ebayuk.low, 100); assert.equal(d.quotes.box.ebayuk.price, 110);
});
test('old history is thinned to one a week', () => { const rows = Array.from({ length: 400 }, (_, i) => [new Date(Date.UTC(2025, 10, 20) + i * 864e5).toISOString().slice(0, 10), 1]); const t = thin(rows, rows.at(-1)[0]); assert.ok(t.length > 225 && t.length < 235, t.length); });
test('small helpers', () => { assert.ok(sane(null, 5)); assert.ok(!sane(100, 400)); assert.deepEqual(addRow([['b', 1]], ['a', 2]), [['a', 2], ['b', 1]]); });
test('CSV rows with a mistake are named, not guessed', () => { const r = parse('date,product,market,price,low,listings,sold\n2026-12-01,box,japan,20000,,12,3\n1/12/2026,box,japan,1,,,\n2026-12-01,nope,japan,1,,,', products); assert.equal(r.rows.length, 1); assert.equal(r.errors.length, 2); });
test('pasted CSV becomes a data set', () => { const r = fromCsv('date,product,market,price,listings,sold\n2026-12-01,"Box, first",tcgplayer,"1,200",5,1\n2026-12-02,"Box, first",tcgplayer,1300,4,2\nbad,x,y,z', {}); assert.equal(r.rows, 2); assert.equal(r.ds.products[0].name, 'Box, first'); assert.equal(r.ds.history['mine-1'].tcgplayer[0][1], 1200); assert.equal(r.errors.length, 1); });
test('the saved calls carry the rule version and what it saw', async () => { const c = calls(await go(null, {})); assert.equal(c.rule, '1.0'); assert.equal(c.calls.box.call, 'none'); assert.ok('lowGap' in c.calls.box.inputs); });
