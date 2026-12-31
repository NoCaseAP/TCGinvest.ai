/* The sealed market hub: draws every screen inside #hub. The sums are in engine.js, the charts in charts.js. */
import { MARKETS, GAMES, RULE, CALLS, COSTS, assess, routes, index, backtest, convert, priceStats, toDay, fromDay } from './engine.js';
import { panes, scatter } from './charts.js';
import { load, fromCsv, COLUMNS } from './data.js';
import { demo } from './demo.js';

const hub = document.getElementById('hub'), HUE = { 'Pokémon': '#C98A00', 'One Piece': '#2458C0', 'Riftbound': '#00A080', 'Magic': '#7A3FD0' }, SLOT = ['#C98A00', '#2458C0', '#00A080', '#7A3FD0'];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/* searches ignore accents, apostrophes, capitals and word order */
const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f'’]/g, '').toLowerCase();
const match = (r, q) => { const t = plain(r.p.name + ' ' + r.p.game); return plain(q).split(/\s+/).every(w => t.includes(w)); };
const keep = { get: (k, d) => { try { const v = JSON.parse(localStorage.getItem('sealed.' + k)); return v ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem('sealed.' + k, JSON.stringify(v)); } catch {} } };
/* saved settings are laid over the defaults, and only numbers and switches that still exist are taken */
const over = (base, saved) => { const out = structuredClone(base); const go = (o, s) => { for (const k in o) if (s && k in s) { if (o[k] && typeof o[k] === 'object') go(o[k], s[k]); else if (typeof s[k] === typeof o[k]) o[k] = s[k]; } }; go(out, saved); return out; };

const S = { mode: keep.get('mode', 'real'), cur: keep.get('cur', 'GBP'), rule: over(RULE, keep.get('rule1')), costs: over(COSTS, keep.get('costs')), stars: keep.get('stars', []), csv: keep.get('csv', ''),
  game: 'All games', type: 'All types', call: 'All calls', find: '', only: false, sort: 'chg30', dir: -1, set: 'Summary', where: [], buyIn: 'any', sellIn: 'any', plus: true, safe: true, full: {}, pick: null, cmp: [], range: 365, idx: 365 };
if (!['EUR', 'GBP', 'USD'].includes(S.cur)) S.cur = 'GBP';
if (!Array.isArray(S.stars)) S.stars = [];
let real = null, DS = null, rows = [], loaded = false;

/* ---------- numbers ---------- */
const SIGN = { EUR: '€', GBP: '£', USD: '$', JPY: '¥' };
const cash = (v, c = S.cur, axis) => v === null || v === undefined || !isFinite(v) ? '–' : (v < 0 ? '−' : '') + SIGN[c] + Math.abs(v).toLocaleString('en-GB', Math.abs(v) >= 1000 || c === 'JPY' || axis ? { maximumFractionDigits: axis && Math.abs(v) < 10 ? 1 : 0 } : { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const pct = (v, d = 1) => v === null || v === undefined || !isFinite(v) ? '–' : (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(d) + '%';
const tone = v => v === null || v === undefined || Math.abs(v) < .05 ? '' : v > 0 ? 'up' : 'dn';
const chg = v => `<span class="${tone(v)}">${pct(v)}</span>`;
const n0 = v => v === null || v === undefined ? '–' : Math.round(v).toLocaleString('en-GB');
const n1 = v => v === null || v === undefined ? '–' : v.toFixed(1);
const dm = (d, y = true) => d ? new Date(d.slice(0, 10) + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(y ? { year: 'numeric' } : {}) }) : '–';
const inCur = (v, m) => convert(v, MARKETS[m].cur, S.cur, DS.fx);
const of4 = v => v === null ? '–' : `${v} of 4`;
const tag = c => `<span class="call c-${c}">${CALLS[c]}</span>`;
const star = id => `<button type="button" class="star" data-star="${esc(id)}" aria-pressed="${S.stars.includes(id)}" aria-label="Watch ${esc(name(id))}"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 2.6l2.3 4.8 5.2.7-3.8 3.6.9 5.2-4.6-2.5-4.6 2.5.9-5.2L2.5 8.1l5.2-.7z"/></svg></button>`;
const prod = id => DS.products.find(p => p.id === id), name = id => prod(id)?.name ?? '';
const link = p => `<a href="#sealed-item-${esc(p.id)}">${esc(p.name)}</a>`;
const who = p => `${link(p)}<small>${esc(p.game)}${p.lang && p.lang !== 'English' ? ', ' + esc(p.lang) : ''}</small>`;

/* ---------- data ---------- */
const use = () => {
  if (S.mode === 'mine' && S.csv) { const r = fromCsv(S.csv, real?.fx || demo(1).fx); DS = r.ds; } else if (S.mode === 'demo') DS = demo();
  else { S.mode = 'real'; DS = real; }
  if (!DS) { DS = { products: [], quotes: {}, history: {}, activity: {}, sources: [], fx: { EUR: 1, USD: 1.07, GBP: .84, JPY: 173 } }; }
  calc();
};
const calc = () => {
  rows = DS.products.map(p => { const a = assess(DS, p.id, S.rule), r = routes(DS, p.id, S.costs, S.cur), q = DS.quotes[p.id] || {}, px = m => q[m] ? inCur(q[m].price, m) : null;
    return { p, id: p.id, a, r, best: r[0] && !r[0].check ? r[0] : null, us: px('tcgplayer'), eu: px('cardmarket'), uk: px('ebayuk'), jp: px('japan'), chg7: a.price.chg7, chg30: a.price.chg30, chg90: a.price.chg90, chg365: a.price.chg365, vs90: a.price.vs90, vol: a.price.vol,
      listings: a.activity.listings, supply30: a.activity.supply30, soldDay: a.activity.soldDay, demand: a.activity.demand, stock: a.activity.stock, checks: a.checks, call: a.call, roi: r[0] && !r[0].check ? r[0].roi : null }; });
  S.cmp = S.cmp.filter(prod); if (!S.cmp.length) S.cmp = [...rows].filter(r => Object.keys(DS.history[r.id] || {}).length).sort((a, b) => (b.us ?? b.eu ?? 0) - (a.us ?? a.eu ?? 0)).slice(0, 3).map(r => r.id);
};
const hasCalls = () => rows.some(r => r.call !== 'none');
const hasActivity = () => Object.keys(DS.activity || {}).length > 0, hasHistory = () => Object.values(DS.history || {}).some(h => Object.values(h).some(r => r.length > 1));
const latest = () => { const l = Object.values(DS.quotes).flatMap(q => Object.values(q).map(x => x.date)).filter(Boolean).sort(); return [l[0], l.at(-1)]; };

/* ---------- shell ---------- */
const TABS = [['', 'Overview'], ['screener', 'Screener'], ['arbitrage', 'Arbitrage'], ['supply', 'Supply and demand'], ['compare', 'Compare'], ['record', 'Track record'], ['feeds', 'Data feeds']];
const seg = (id, opts, val, label) => `<div class="sg" role="group" aria-label="${label}">${opts.map(([v, t]) => `<button type="button" data-${id}="${esc(v)}" aria-pressed="${v === val}">${esc(t)}</button>`).join('')}</div>`;
const pickList = (id, opts, val, label) => `<label class="sel"><span>${label}</span><select id="${id}">${opts.map(o => { const [v, t] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(v)}"${v === val ? ' selected' : ''}>${esc(t)}</option>`; }).join('')}</select></label>`;
hub.innerHTML = `<nav class="rail" aria-label="Sealed hub"><p>Sealed</p>${TABS.map(([k, t]) => `<a href="#sealed${k && '-' + k}">${t}</a>`).join('')}</nav>
<div class="work"><div class="tools"><div class="find"><label class="sr" for="hq">Find a product</label><input id="hq" type="search" placeholder="Find a product" autocomplete="off" role="combobox" aria-expanded="false" aria-controls="hits" aria-autocomplete="list"><ul id="hits" role="listbox" hidden></ul></div><div id="modes"></div><div id="curs"></div></div><p id="note"></p><div id="page" tabindex="-1"></div>
<p class="fine">General information, not financial advice. Prices can fall as well as rise, and past results do not tell you what happens next.</p></div>`;
const $ = i => document.getElementById(i), page = $('page');
const shell = () => {
  $('modes').innerHTML = seg('mode', [['real', 'Market data'], ['demo', 'Demo'], ...(S.csv ? [['mine', 'My data']] : [])], S.mode, 'Data shown');
  $('curs').innerHTML = seg('cur', [['GBP', '£'], ['EUR', '€'], ['USD', '$']], S.cur, 'Currency');
  const [a, z] = latest(), n = $('note'), old = z && (Date.now() - Date.parse(z)) / 864e5 > 4; n.className = S.mode === 'demo' ? 'demo' : '';
  n.textContent = S.mode === 'demo' ? 'Demo data. Every set name, price, sale and call here is invented, to show the hub with all its feeds connected.' : !loaded ? 'Loading prices' : !z ? 'No market data is loaded yet. Open Data feeds to add some, or switch to the demo.'
    : `${old ? 'These prices are out of date. ' : ''}Prices from ${a === z ? dm(z) : `${dm(a)} to ${dm(z)}`}, ${DS.products.length} products. ${[...new Set(Object.values(DS.quotes).flatMap(Object.keys))].map(m => MARKETS[m]?.name).filter(Boolean).join(' and ')}. Exchange rates from ${dm(DS.fx.date)}.`;
};
const head = (t, sub, extra = '') => `<div class="ph"><div><h1>${t}</h1>${sub ? `<p>${sub}</p>` : ''}</div>${extra}</div>`;
const empty = (t, d) => `<div class="none"><b>${t}</b><p>${d}</p><p><a href="#sealed-feeds">Open data feeds</a><button type="button" data-mode="demo">See it with demo data</button></p></div>`;
const table = (cls, th, trs, cap) => `<div class="tw" tabindex="0" role="region" aria-label="${cap}"><table class="${cls}"><thead><tr>${th.map(h => { const [t, c] = Array.isArray(h) ? h : [h, '']; return `<th scope="col" class="${c}">${t}</th>`; }).join('')}</tr></thead><tbody>${trs.join('')}</tbody></table></div>`;

/* long lists open short, with a button for the rest */
const more = (key, total, cut) => total > cut && !S.full[key] ? `<p class="mr"><button type="button" class="bt" data-full="${key}">Show all ${total}</button></p>` : '';
const some = (key, list, cut) => S.full[key] ? list : list.slice(0, cut);

/* ---------- overview ---------- */
const gapNote = r => r.check ? `<button type="button" class="flag" data-route="${esc(r.id)}|${r.from}|${r.to}" aria-label="Check before you act">Check</button>` : '';
const bestRoutes = () => rows.filter(r => r.best).map(r => r.best).sort((a, b) => b.roi - a.roi);
const overview = () => {
  if (!rows.length) return head('Sealed market overview') + empty('No market data yet', 'The hub fills in as soon as a feed or a CSV file is connected.');
  const br = bestRoutes(), odd = rows.filter(r => r.r[0]?.check).length, win = br.filter(r => r.profit > 0), mv = rows.filter(r => r.chg30 !== null).sort((a, b) => b.chg30 - a.chg30), up = mv.filter(r => r.chg30 > 0).length;
  const act = hasCalls(), order = ['buy', 'sell', 'hold', 'ignore'], calls = rows.filter(r => r.call === 'buy' || r.call === 'sell').sort((a, b) => a.call < b.call ? -1 : a.call > b.call ? 1 : (b.checks ?? 0) - (a.checks ?? 0) || (b.chg90 ?? 0) - (a.chg90 ?? 0)), mid = mv.length ? mv[mv.length >> 1].chg30 : null;
  const li = r => `<tr><td class="nm">${who(r.p)}</td><td>${cash(r.us ?? r.eu ?? r.uk ?? r.jp)}</td><td>${chg(r.chg30)}</td></tr>`, k = Math.min(5, Math.floor(mv.length / 2));
  return head('Sealed market overview') + `<dl class="strip2">
<div><dt>Products followed</dt><dd>${rows.length}</dd><dd>${new Set(DS.products.map(p => p.game)).size} games</dd></div>
<div><dt>Up over 30 days</dt><dd>${mv.length ? `${up} of ${mv.length}` : '–'}</dd><dd>${mv.length ? `Middle product ${pct(mid)}` : 'Needs price history'}</dd></div>
<div><dt>Gaps that survive costs</dt><dd>${win.length} of ${br.length}</dd><dd>${win.length ? `Widest ${pct(win[0].roi, 0)}` : 'None right now'}${odd ? `, ${odd} doubtful left out` : ''}</dd></div>
<div><dt>Buy and sell calls</dt><dd>${act ? calls.length : '–'}</dd><dd>${act ? order.map(c => `${rows.filter(r => r.call === c).length} ${c}`).join(', ') : 'Needs 90 days of prices'}</dd></div></dl>
<div class="g21"><section><div class="sh"><h2>Sealed price index</h2>${seg('idx', [[90, '3M'], [180, '6M'], [365, '1Y'], [1100, 'All']], S.idx, 'Time range')}</div>${hasHistory() ? '<div id="c-idx"></div><p class="q">Every product counts equally, and each line starts at 100.</p>' : '<div class="none"><b>The index needs price history</b><p>It starts to draw once the daily feed has saved a few weeks of prices.</p></div>'}</section>
<section><div class="sh"><h2>Widest gaps after costs</h2><a href="#sealed-arbitrage">All routes</a></div>${br.length ? table('lite', [['Buy, then sell', 'l'], 'Profit', 'Return'], br.slice(0, 7).map(r => `<tr><td class="nm">${link(prod(r.id))}<small>${MARKETS[r.from].name} to ${MARKETS[r.to].name} ${gapNote(r)}</small></td><td>${cash(r.profit)}</td><td>${chg(r.roi)}</td></tr>`), 'Widest gaps after costs') : '<div class="none"><b>No product has two markets yet</b><p>A gap needs the same product priced in two places.</p></div>'}</section></div>
<div class="g3"><section><div class="sh"><h2>Rising, 30 days</h2></div>${mv.length ? table('lite', [['Product', 'l'], 'Price', 'Change'], mv.slice(0, k).map(li), 'Rising') : '<p class="q">Needs price history.</p>'}</section>
<section><div class="sh"><h2>Falling, 30 days</h2></div>${mv.length ? table('lite', [['Product', 'l'], 'Price', 'Change'], mv.slice(-k).reverse().map(li), 'Falling') : '<p class="q">Needs price history.</p>'}</section>
<section><div class="sh"><h2>Trial calls</h2><a href="#sealed-supply">How calls work</a></div>${act ? table('lite', [['Product', 'l'], 'Buy checks', 'Call'], calls.slice(0, 5).map(r => `<tr><td class="nm">${link(r.p)}<small>${esc(r.a.why)}</small></td><td>${of4(r.checks)}</td><td>${tag(r.call)}</td></tr>`), 'Calls') : '<div class="none"><b>No calls yet</b><p>A call needs 90 days of prices and the lowest listing. We leave it blank rather than guess.</p></div>'}</section></div>`;
};
const cut = (pts, days) => { if (!pts.length) return pts; const end = toDay(pts.at(-1)[0]); return pts.filter(p => toDay(p[0]) >= end - days); };
const rebase = pts => pts.length ? pts.map(p => [toDay(p[0]), p[1] / pts[0][1] * 100]) : [];
const drawIndex = () => { const box = $('c-idx'); if (!box) return; const g = [...new Set(DS.products.map(p => p.game))]; const list = g.map((x, i) => ({ name: x, color: HUE[x] || SLOT[i % 4], pts: rebase(cut(index(DS, DS.products.filter(p => p.game === x).map(p => p.id)), S.idx)) })).filter(s => s.pts.length > 1);
  panes(box, [{ title: '', kind: 'line', h: 270, base: 100, fmt: v => v.toFixed(v % 1 ? 1 : 0), series: list }], 'Sealed price index by game'); };

/* ---------- screener ---------- */
const C = {
  call: ['Call', r => tag(r.call), r => ['buy', 'sell', 'hold', 'ignore', 'none'].indexOf(r.call)], checks: ['Buy checks', r => of4(r.checks)],
  us: ['TCGplayer', r => cash(r.us)], eu: ['Cardmarket', r => cash(r.eu)], uk: ['eBay UK', r => cash(r.uk)], jp: ['Japan', r => cash(r.jp)],
  chg7: ['7 days', r => chg(r.chg7)], chg30: ['30 days', r => chg(r.chg30)], chg90: ['90 days', r => chg(r.chg90)], chg365: ['1 year', r => chg(r.chg365)], vs90: ['Against 90-day average', r => chg(r.vs90)], vol: ['Yearly swing', r => r.vol === null ? '–' : n0(r.vol) + '%'],
  listings: ['Listings', r => n0(r.listings)], supply30: ['Listings, 30 days', r => chgFlip(r.supply30)], soldDay: ['Sold a day', r => n1(r.soldDay)], demand: ['Sales trend', r => chg(r.demand)], stock: ['Days of stock', r => n0(r.stock)], roi: ['Best route', r => r.best ? chg(r.roi) : r.r[0] ? '<span class="flag">Check</span>' : '–']
};
/* more listings is not good news for a holder, so the colours swap */
const chgFlip = v => `<span class="${tone(v === null ? v : -v)}">${pct(v)}</span>`;
const SETS = { Summary: ['call', 'checks', 'us', 'eu', 'chg7', 'chg30', 'chg90', 'stock', 'roi'], Prices: ['us', 'eu', 'uk', 'jp', 'chg7', 'chg30', 'chg90', 'chg365', 'vs90', 'vol'], Supply: ['call', 'checks', 'listings', 'supply30', 'soldDay', 'demand', 'stock', 'chg30'] };
const val = (r, k) => C[k][2] ? C[k][2](r) : r[k];
const screen = () => rows.filter(r => (S.game === 'All games' || r.p.game === S.game) && (S.type === 'All types' || r.p.type === S.type) && (S.call === 'All calls' || CALLS[r.call] === S.call) && (!S.only || S.stars.includes(r.id)) && match(r, S.find)
  && S.where.every(w => w.v === '' || (r[w.k] !== null && (w.op === '≥' ? r[w.k] >= +w.v : r[w.k] <= +w.v))))
  .sort((a, b) => { if (S.sort === 'name') return S.dir * a.p.name.localeCompare(b.p.name); const x = val(a, S.sort), y = val(b, S.sort); return x === null && y === null ? 0 : x === null ? 1 : y === null ? -1 : S.dir * (x - y); });
const live = cols => cols.filter(k => k === 'call' ? hasCalls() : rows.some(r => r[k] !== null));
const NUMS = Object.keys(C).filter(k => k !== 'call');
const grid = () => {
  const l = screen(), cols = live(SETS[S.set]), arrow = k => S.sort === k ? `<i>${S.dir < 0 ? '↓' : '↑'}</i>` : '';
  const th = (k, t, c = '') => `<th scope="col" class="${c}" aria-sort="${S.sort === k ? (S.dir < 0 ? 'descending' : 'ascending') : 'none'}"><button type="button" data-sort="${k}">${t}${arrow(k)}</button></th>`;
  $('grid').innerHTML = `<p class="cnt" aria-live="polite">${l.length} of ${rows.length} products</p>` + (l.length ? `<div class="tw" tabindex="0" role="region" aria-label="Screener results"><table class="hb"><thead><tr><th class="st"><span class="sr">Watch</span></th>${th('name', 'Product', 'l')}${cols.map(k => th(k, C[k][0])).join('')}</tr></thead><tbody>${some('grid', l, 50).map(r => `<tr><td class="st">${star(r.id)}</td><td class="nm">${who(r.p)}</td>${cols.map(k => `<td>${C[k][1](r)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>${more('grid', l.length, 50)}` : `<div class="none"><b>Nothing matches</b><p>${S.only && !S.stars.length ? 'You are not watching anything yet. Use the star beside a product.' : 'Loosen a filter or clear them all.'}</p><p><button type="button" data-clear>Clear filters</button></p></div>`);
};
const screener = () => {
  if (!rows.length) return head('Screener') + empty('Nothing to screen yet', 'Connect a feed or add a CSV file first.');
  return head('Screener', '', `<button type="button" class="bt" data-copy>Copy as CSV</button>`) + `<div class="fl"><label class="sel"><span>Search</span><input id="s-find" type="search" value="${esc(S.find)}" autocomplete="off"></label>${pickList('s-game', ['All games', ...new Set(DS.products.map(p => p.game))], S.game, 'Game')}${pickList('s-type', ['All types', ...new Set(DS.products.map(p => p.type))], S.type, 'Product type')}${hasCalls() ? pickList('s-call', ['All calls', ...Object.values(CALLS)], S.call, 'Call') : ''}<label class="ck"><input type="checkbox" id="s-only"${S.only ? ' checked' : ''}>Watchlist only</label></div>
<div class="fl" id="conds"></div><div class="fl">${seg('set', Object.keys(SETS).map(k => [k, k]), S.set, 'Columns')}</div><div id="grid"></div>`;
};
const conds = () => { const b = $('conds'); if (b) b.innerHTML = S.where.map((w, i) => `<div class="cond"><label class="sr" for="w-k${i}">Measure</label><select id="w-k${i}" data-wk="${i}">${NUMS.map(k => `<option value="${k}"${k === w.k ? ' selected' : ''}>${C[k][0]}</option>`).join('')}</select><label class="sr" for="w-o${i}">Comparison</label><select id="w-o${i}" data-wo="${i}"><option${w.op === '≥' ? ' selected' : ''}>≥</option><option${w.op === '≤' ? ' selected' : ''}>≤</option></select><label class="sr" for="w-v${i}">Value</label><input id="w-v${i}" data-wv="${i}" inputmode="decimal" type="number" step="any" value="${esc(w.v)}" placeholder="Value"><button type="button" data-wx="${i}" aria-label="Remove this filter">Remove</button></div>`).join('') + '<button type="button" class="bt" data-wadd>Add a filter</button>'; };

/* ---------- arbitrage ---------- */
const allRoutes = () => rows.flatMap(r => r.r).filter(r => (S.buyIn === 'any' || r.from === S.buyIn) && (S.sellIn === 'any' || r.to === S.sellIn) && (S.game === 'All games' || prod(r.id).game === S.game) && (!S.plus || r.profit > 0) && (!S.safe || !r.check)).sort((a, b) => b.roi - a.roi);
const ladder = r => { if (!r) return '<p class="q">Pick a route to see where the money goes.</p>'; const A = MARKETS[r.from], B = MARKETS[r.to], q = DS.quotes[r.id], top = Math.max(r.sale, r.landed), L = (t, v, c = '', sub = '') => `<li class="${c}"><span>${t}${sub ? `<small>${sub}</small>` : ''}</span><b>${cash(v)}</b><i style="width:${Math.max(.6, Math.abs(v) / top * 100).toFixed(1)}%"></i></li>`;
  const native = (m, v) => MARKETS[m].cur === S.cur ? '' : cash(v, MARKETS[m].cur);
  return `<h2>${link(prod(r.id))}</h2><p class="q">Buy on ${A.name} (${A.region}), sell on ${B.name} (${B.region}), each unit</p><ol class="lad">${L(q[r.from].low ? 'Lowest listing' : 'Market price', r.buy, '', native(r.from, q[r.from].low || q[r.from].price))}${r.buyFee ? L('Buying fee', r.buyFee) : ''}${L('Shipping share', r.ship, '', `${S.costs.units} a parcel`)}${r.duty ? L('Import duty', r.duty) : ''}${r.vat ? L('Import VAT', r.vat) : ''}${L('Landed cost', r.landed, 'sum')}${L('Market price there', r.sale, '', native(r.to, q[r.to].price))}${L('Selling fees', -r.sellFee)}${L(r.profit >= 0 ? 'Profit' : 'Loss', r.profit, 'sum ' + (r.profit >= 0 ? 'win' : 'lose'))}</ol>
<dl class="kv"><div><dt>Return on landed cost</dt><dd>${chg(r.roi)}</dd></div><div><dt>Gap before costs</dt><dd>${pct(r.gross)}</dd></div><div><dt>Break-even selling price</dt><dd>${cash(r.breakEven)}</dd></div></dl>${r.flags.length ? `<div class="warn"><b>Check before you act</b>${r.flags.map(f => `<p>${esc(f.text)}</p>`).join('')}</div>` : ''}`; };
const drawRoutes = () => {
  const l = allRoutes(); let r = l.find(x => S.pick === x.id + '|' + x.from + '|' + x.to); if (!r && S.pick) { const [id, a, b] = S.pick.split('|'); r = rows.find(x => x.id === id)?.r.find(x => x.from === a && x.to === b); } r ||= l[0];
  const key = r && r.id + '|' + r.from + '|' + r.to;
  $('rt-l').innerHTML = `<p class="cnt" aria-live="polite">${l.length} ${l.length === 1 ? 'route' : 'routes'}${S.plus ? ' that make money after costs' : ''}</p>` + (l.length ? table('hb pick', [['Product', 'l'], ['Route', 'l wide'], ['Landed cost', 'wide'], ['After fees', 'wide'], 'Profit', 'Return', ''], some('routes', l, 25).map(x => { const k = x.id + '|' + x.from + '|' + x.to; return `<tr class="${k === key ? 'on' : ''}"><td class="nm"><button type="button" data-route="${esc(k)}"${k === key ? ' aria-current="true"' : ''}>${esc(name(x.id))}</button><small class="wide">${esc(prod(x.id).game)}</small><small class="slim">${MARKETS[x.from].name} to ${MARKETS[x.to].name}${x.check ? ' <span class="flag">Check</span>' : ''}</small></td><td class="l wide">${MARKETS[x.from].name} to ${MARKETS[x.to].name}</td><td class="wide">${cash(x.landed)}</td><td class="wide">${cash(x.net)}</td><td><b class="${tone(x.profit)}">${cash(x.profit)}</b></td><td>${chg(x.roi)}</td><td>${x.check ? '<span class="flag">Check</span>' : ''}</td></tr>`; }), 'Routes') + more('routes', l.length, 25) : `<div class="none"><b>No route makes money after costs</b><p>That is common. Untick the boxes above to see how far off each one is, and the ones we doubt.</p></div>`);
  $('rt-d').innerHTML = ladder(r);
};
const inp = (path, v, unit) => `<label class="nf"><span class="sr">${path}</span><input type="number" step="any" min="0" inputmode="decimal" id="k-${path.replace(/\./g, '-')}" data-cost="${path}" value="${v}"><span>${unit}</span></label>`;
const LANES = { home: 'Within one region', EUUK: 'Europe and UK', EUUS: 'Europe and US', EUJP: 'Europe and Japan', UKUS: 'UK and US', UKJP: 'UK and Japan', JPUS: 'Japan and US' };
const arbitrage = () => {
  if (!rows.some(r => r.r.length)) return head('Arbitrage') + empty('No product has two markets yet', 'A route needs the same product priced in at least two places.');
  const ms = Object.keys(MARKETS).filter(m => rows.some(r => DS.quotes[r.id]?.[m])), opt = ms.map(m => [m, MARKETS[m].name]), K = S.costs, regs = [...new Set(ms.map(m => MARKETS[m].region))], lanes = Object.keys(LANES).filter(k => k === 'home' || regs.some(a => regs.some(b => a + b === k || b + a === k)));
  const px = rows.map(r => { const v = ms.map(m => { const q = DS.quotes[r.id]?.[m]; return q ? inCur(q.price, m) : null; }), ok = v.filter(x => x !== null); return { r, v, lo: Math.min(...ok), hi: Math.max(...ok), n: ok.length }; }).filter(x => x.n > 1).sort((a, b) => b.hi - a.hi);
  return head('Arbitrage', 'Buy at the lowest listing in one market and sell at the usual price in another, after every cost on the way') + `<div class="fl">${pickList('a-buy', [['any', 'Any market'], ...opt], S.buyIn, 'Buy in')}${pickList('a-sell', [['any', 'Any market'], ...opt], S.sellIn, 'Sell in')}${pickList('a-game', ['All games', ...new Set(DS.products.map(p => p.game))], S.game, 'Game')}<label class="ck"><input type="checkbox" id="a-plus"${S.plus ? ' checked' : ''}>Only routes that make money</label><label class="ck"><input type="checkbox" id="a-safe"${S.safe ? ' checked' : ''}>Leave out doubtful matches</label></div>
<div class="g21 arb"><section id="rt-l"></section><section id="rt-d" class="side"></section></div>
<section><div class="sh"><h2>One product, every market</h2></div><p class="q">Usual prices before any costs, dearest products first</p>${table('hb mx', [['Product', 'l'], ...ms.map(m => MARKETS[m].name), 'Dearest over cheapest'], some('prices', px, 15).map(x => `<tr><td class="nm">${who(x.r.p)}</td>${x.v.map((v, i) => { const q = DS.quotes[x.r.id][ms[i]]; return v === null ? '<td>–</td>' : `<td class="${v === x.lo ? 'lo' : ''}">${cash(v)}<small>${v === x.lo ? 'Cheapest' : pct((v / x.lo - 1) * 100, 0)}${MARKETS[ms[i]].cur !== S.cur ? `, ${cash(q.price, MARKETS[ms[i]].cur)}` : ''}</small></td>`; }).join('')}<td>${pct((x.hi / x.lo - 1) * 100, 0)}</td></tr>`), 'Prices by market')}${more('prices', px.length, 15)}</section>
<section><div class="sh"><h2>Your costs</h2><button type="button" class="bt" data-reset="costs">Back to our figures</button></div><p class="q">These drive every profit on this page and are saved in this browser. Duty and tax rules changed several times in 2026, so check yours before you buy. Duty depends on where a box was made, not only where it ships from.</p>
<div class="kf"><fieldset><legend>Each market</legend>${table('form', [['Market', 'l'], 'Selling fees', 'Fixed fee a sale', 'Buying fee'], ms.map(m => `<tr><td class="l">${MARKETS[m].name}</td><td>${inp('sell.' + m, K.sell[m], '%')}</td><td>${inp('sellFixed.' + m, K.sellFixed[m], SIGN[MARKETS[m].cur])}</td><td>${inp('buy.' + m, K.buy[m], '%')}</td></tr>`), 'Market fees')}</fieldset>
<fieldset><legend>Importing into</legend>${table('form', [['Region', 'l'], 'Duty', 'VAT'], regs.map(g => `<tr><td class="l">${{ US: 'United States', EU: 'European Union', UK: 'United Kingdom', JP: 'Japan' }[g]}</td><td>${inp('duty.' + g, K.duty[g], '%')}</td><td>${inp('vat.' + g, K.vat[g], '%')}</td></tr>`), 'Import costs')}<label class="ck"><input type="checkbox" id="k-vat"${K.vatBack ? ' checked' : ''}>I can claim import VAT back</label></fieldset>
<fieldset><legend>Shipping, a parcel</legend>${table('form', [['Between', 'l'], 'Cost'], lanes.map(k => `<tr><td class="l">${LANES[k]}</td><td>${inp('ship.' + k, K.ship[k], '€')}</td></tr>`), 'Shipping costs')}<p class="un">Units in a parcel ${inp('units', K.units, 'units')}</p></fieldset></div>
<details><summary>Where our figures come from</summary><p>TCGplayer 10.75% commission plus 2.5% and $0.30 payment, from its fee page. Cardmarket 5% commission and a 1% buyer trustee fee, from CardNexus’s fee comparison. US duty 12.5% on trading cards from Japan since 24 July 2026, from SealedJapan. EU duty free and UK 2%, from dutiable.io. EU VAT differs by country, and 21% is used as a middle figure. eBay UK, Japan and shipping figures are our estimates. All read on 24 December 2026.</p></details></section>`;
};

/* ---------- supply and demand ---------- */
const RL = {
  'Buy: every one of these': { 'buy.chg30': ['Up over 30 days by at least', '%'], 'buy.chg90': ['Up over 90 days by at least', '%'], 'buy.gapMin': ['Lowest listing no lower than', '%'], 'buy.gapMax': ['Lowest listing no higher than', '%'], 'buy.minAge': ['Days since release, at least', 'days'], 'buy.maxAge': ['Days since release, at most', 'days'] },
  'Sell: every one of these': { 'sell.chg30': ['30-day change at most', '%'], 'sell.chg90': ['90-day change at most', '%'], 'sell.gap': ['Lowest listing at or below', '%'] },
  'Ignore: either of these': { 'minPrice.sealed': ['Price under', '$'], minMoves: ['Price moved in fewer weeks than', '%'] },
  'Hold instead of buy: any of these': { 'supply.buyMaxSupply30': ['Listings up over 30 days by', '%'], 'supply.buyMinDemand': ['Daily sales change at most', '%'], 'supply.buyMaxStock': ['Days of stock at least', 'days'] } };
const pathOf = (o, p) => p.split('.').reduce((a, k) => a[k], o);
const edited = () => JSON.stringify(S.rule) !== JSON.stringify(RULE);
const rf = (path, unit, label) => { const v = pathOf(S.rule, path); return `<label class="nf"><span>${label}</span><input type="number" step="any" inputmode="decimal" id="r-${path.replace(/\./g, '-')}" data-rule="${path}" value="${path === 'minMoves' ? v * 100 : v}"><span>${unit}</span></label>`; };
const TRIAL = 'Tested once on 2026 prices it had never seen, and not proven. After fees and 26 weeks, products it called a buy lost 5.1% on average, while buying everything lost 7.4%. Products it called a sell mostly still rose, just less than the rest.';
const ruleForm = () => `<section><div class="sh"><h2>The rule behind each call</h2><button type="button" class="bt" data-reset="rule">Back to our rule</button></div><p class="q">${edited() ? 'You have changed the rule, so the test below does not cover these calls. ' : ''}${TRIAL} The limits on listings and sales are our judgement, because no past figures exist to test them on.</p>
<div class="kf">${Object.entries(RL).map(([t, l]) => `<fieldset><legend>${t}</legend>${Object.entries(l).map(([k, [n, u]]) => rf(k, u, n)).join('')}</fieldset>`).join('')}
<fieldset class="tx"><legend>What each call means</legend><dl><dt>${tag('buy')}</dt><dd>Rising steadily, 6 months to 3 years old, and still on sale near the market price.</dd><dt>${tag('sell')}</dt><dd>Falling for three months while sellers undercut each other.</dd><dt>${tag('hold')}</dt><dd>Rising, but not a clean moment to buy more.</dd><dt>${tag('ignore')}</dt><dd>No clear trend, or too cheap or too rarely traded to cover the fees.</dd><dt>${tag('none')}</dt><dd>A figure is missing, so we do not guess.</dd></dl></fieldset></div></section>`;
const supply = () => {
  if (!rows.length) return head('Supply and demand') + empty('No market data yet', 'Connect a feed or add a CSV file first.');
  const act = hasActivity(), o = ['buy', 'sell', 'hold', 'ignore', 'none'], l = [...rows].sort((a, b) => o.indexOf(a.call) - o.indexOf(b.call) || (b.checks ?? 0) - (a.checks ?? 0) || (b.chg90 ?? 0) - (a.chg90 ?? 0));
  const cols = act ? [['Listings', r => n0(r.listings)], ['Listings, 30 days', r => chgFlip(r.supply30)], ['Sold a day', r => n1(r.soldDay)], ['Sales trend', r => chg(r.demand)], ['Days of stock', r => n0(r.stock)]] : [['30 days', r => chg(r.chg30)], ['90 days', r => chg(r.chg90)], ['Lowest listing', r => pct(r.a.inputs.lowGap, 0)]];
  return head('Supply and demand', act ? 'Products towards the top left have fewer listings and faster sales than a month ago' : 'Trial calls for every product, from its price and lowest listing') + (act ? `<section><div id="c-sup"></div><p class="key">${o.slice(0, 4).map(c => `<span><i style="background:${CC[c]}"></i>${CALLS[c]}</span>`).join('')}</p></section>` : `<div class="none"><b>Listing counts and sales are not connected</b><p>An eBay key adds daily listing counts, and sales can be added by CSV. Then this page charts supply against demand, and either one can turn a buy into a hold.</p><p><a href="#sealed-feeds">Open data feeds</a><button type="button" data-mode="demo">See it with demo data</button></p></div>`)
    + `<section>${table('hb', [['Product', 'l'], 'Call', 'Buy checks', ...cols.map(c => c[0]), ['Why', 'l']], some('calls', l, 50).map(r => `<tr><td class="nm">${who(r.p)}</td><td>${tag(r.call)}</td><td>${of4(r.checks)}</td>${cols.map(c => `<td>${c[1](r)}</td>`).join('')}<td class="l why">${esc(r.a.why)}</td></tr>`), 'Calls by product')}${more('calls', l.length, 50)}</section>` + ruleForm();
};
const CC = { buy: '#0A7A3A', sell: '#C4121B', hold: '#111111', ignore: '#9A9A9A', none: '#9A9A9A' };
const drawSupply = () => { const b = $('c-sup'); if (b) scatter(b, rows.filter(r => r.supply30 !== null && r.demand !== null).map(r => ({ id: r.id, href: '#sealed-item-' + r.id, name: r.p.set, x: r.supply30, y: r.demand, color: CC[r.call], rows: [['Call', CALLS[r.call]], ['Listings, 30 days', pct(r.supply30)], ['Sales trend', pct(r.demand)], ['Days of stock', n0(r.stock)]] })), { label: 'Listings change against sales change', fmt: v => pct(v, 0), corner: 'Tightening', xName: 'Change in listings over 30 days', yName: 'Change in daily sales' }); };

/* ---------- compare ---------- */
const compare = () => {
  if (!hasHistory()) return head('Compare') + empty('Comparing needs price history', 'The daily feed adds a price each day, and a CSV can bring older prices in.');
  const l = S.cmp.map(id => rows.find(r => r.id === id)), all = rows.filter(r => Object.values(DS.history[r.id] || {}).some(h => h.length > 1)).sort((a, b) => a.p.name.localeCompare(b.p.name)), line = (t, f) => `<tr><th scope="row" class="l">${t}</th>${l.map(r => `<td>${f(r)}</td>`).join('')}</tr>`;
  return head('Compare', 'Up to four products, each starting at 100') + `<div class="fl chosen">${l.map((r, i) => `<span class="pill"><i style="background:${SLOT[i]}"></i>${esc(r.p.name)}<button type="button" data-drop="${esc(r.id)}" aria-label="Remove ${esc(r.p.name)}">Remove</button></span>`).join('')}${l.length < 4 ? pickList('c-add', [['', 'Choose a product'], ...all.filter(r => !S.cmp.includes(r.id)).map(r => [r.id, r.p.name])], '', 'Add') : ''}${seg('range', [[90, '3M'], [180, '6M'], [365, '1Y'], [1100, 'All']], S.range, 'Time range')}</div><section><div id="c-cmp"></div></section>
<section><div class="tw" tabindex="0" role="region" aria-label="Figures side by side"><table class="hb cmp"><thead><tr><th></th>${l.map((r, i) => `<th scope="col"><i style="background:${SLOT[i]}"></i>${link(r.p)}</th>`).join('')}</tr></thead><tbody>${line('Game', r => esc(r.p.game))}${line('Released', r => dm(r.p.released))}${[['TCGplayer', 'us'], ['Cardmarket', 'eu'], ['eBay UK', 'uk'], ['Japan', 'jp']].filter(x => l.some(r => r[x[1]] !== null)).map(([t, k]) => line(t, r => cash(r[k]))).join('')}${line('30 days', r => chg(r.chg30))}${line('90 days', r => chg(r.chg90))}${line('1 year', r => chg(r.chg365))}${line('Yearly swing', r => r.vol === null ? '–' : n0(r.vol) + '%')}${hasActivity() ? line('Listings', r => n0(r.listings)) + line('Days of stock', r => n0(r.stock)) : ''}${hasCalls() ? line('Buy checks', r => of4(r.checks)) + line('Call', r => tag(r.call)) : ''}${line('Best route after costs', C.roi[1])}</tbody></table></div></section>`;
};
const drawCompare = () => { const b = $('c-cmp'); if (b) { const raw = S.cmp.map(id => cut(DS.history[id]?.[rows.find(r => r.id === id).a.market] || [], S.range)), from = raw.filter(r => r.length).map(r => r[0][0]).sort().at(-1); panes(b, [{ title: '', kind: 'line', h: 300, base: 100, fmt: v => v.toFixed(v % 1 ? 1 : 0), series: S.cmp.map((id, i) => ({ name: prod(id).set, color: SLOT[i], pts: rebase(raw[i].filter(p => p[0] >= from)) })) }], 'Prices compared, starting at 100'); } };

/* ---------- track record ---------- */
const record = () => {
  const t = head('Track record', 'What happened 26 weeks after every buy and sell call, good or bad, beside simply holding everything');
  const b = hasHistory() ? backtest(DS, S.rule, 182, S.costs) : null;
  if (!b || !b.calls.length) return t + empty('There are no calls to score yet', 'Scoring starts once a product has three months of weekly prices and lowest listings. Every call will stay on this page, including the wrong ones.');
  const box = (k, x) => `<div><dt>${k}</dt><dd>${pct(x.avg)}</dd><dd>${x.count} calls, ${x.done} finished</dd></div>`;
  const range = `<div><dt>Worst after a buy</dt><dd>${pct(b.buy.worst)}</dd><dd>Best ${pct(b.buy.best)}</dd></div>`, tested = S.mode === 'real' && !edited();
  /* with real prices the headline is the one-off test, not this replay, because the replay flatters the rule */
  return t + (tested ? `<dl class="strip2"><div><dt>After a buy call, in our test</dt><dd>−5.1%</dd><dd>26 weeks, after fees</dd></div><div><dt>Buying everything instead</dt><dd>−7.4%</dd><dd>Same weeks, after fees</dd></div><div><dt>Calls listed below</dt><dd>${b.calls.length}</dd><dd>${b.buy.done + b.sell.done} finished</dd></div>${range}</dl>` : `<dl class="strip2">${box('After a buy call', b.buy)}${box('After a sell call', b.sell)}<div><dt>Holding everything</dt><dd>${pct(b.base)}</dd><dd>Average of all products, same weeks</dd></div>${range}</dl>`) + `<p class="q">${S.mode === 'demo' ? 'These results come from invented prices, so they say nothing about how the rule would do in real life. ' : S.mode === 'real' && !edited() ? TRIAL + ' The list below replays the rule on the products we follow today. That favours products that did well, so do not read an average from it. ' : ''}Buys and holding everything are after selling fees, before postage. Sells show how far the market price moved after the call.</p>
<section>${table('hb', [['Called', 'l'], ['Product', 'l'], 'Call', 'Price then', '26 weeks later', 'Change'], some('record', b.calls, 40).map(c => `<tr><td class="l">${dm(c.date)}</td><td class="nm">${who(prod(c.id))}</td><td>${tag(c.call)}</td><td>${cash(c.entry, c.cur)}</td><td>${c.exit ? cash(c.exit, c.cur) : 'Still open'}</td><td>${c.ret === null ? '–' : chg(c.ret)}</td></tr>`), 'Every call')}${more('record', b.calls.length, 40)}</section>`;
};

/* ---------- one product ---------- */
const item = id => {
  const r = rows.find(x => x.id === id); if (!r) return head('Product not found') + `<div class="none"><b>This product is not in the data shown</b><p>It may belong to the demo or to your own data.</p><p><a href="#sealed-screener">Open the screener</a></p></div>`;
  const p = r.p, a = r.a, q = DS.quotes[id] || {}, hist = DS.history[id]?.[a.market] || [], act = DS.activity[id] || [], cur = a.price.cur, c = v => cash(v === null ? null : convert(v, cur, S.cur, DS.fx));
  const kv = l => `<dl class="kv">${l.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`, basis = a.price.basis30 ? ' against its average' : '';
  return `<p class="crumb"><a href="#sealed-screener">Screener</a></p>` + head(esc(p.name), [p.game, p.type, p.lang, p.released && (Date.parse(p.released) > Date.now() ? 'out ' : 'released ') + dm(p.released)].filter(Boolean).map(esc).join(', '), `<div class="hd">${star(id)}<button type="button" class="bt" data-cmp="${esc(id)}">Compare</button></div>`) + `<div class="g21 sheet"><div>
<section class="px"><p><b>${c(a.price.price)}</b>${chg(a.price.chg30)}<span>${a.price.chg30 === null ? '' : `30 days${basis}, `}${MARKETS[a.market]?.name || ''}</span></p>${hist.length > 1 ? seg('range', [[90, '3M'], [180, '6M'], [365, '1Y'], [1100, 'All']], S.range, 'Time range') : ''}</section>
<section>${hist.length > 1 ? `<div id="c-item"></div><details><summary>Show the figures</summary>${table('lite', [['Date', 'l'], 'Price', 'Listings', 'Sold'], hist.filter((_, i) => (hist.length - 1 - i) % Math.max(1, Math.floor(hist.length / 40)) === 0).reverse().map(h => { const x = act.find(y => y[0] === h[0]); return `<tr><td class="l">${dm(h[0])}</td><td>${c(h[1])}</td><td>${x ? n0(x[1]) : '–'}</td><td>${x ? n0(x[2]) : '–'}</td></tr>`; }), 'Price history')}</details>` : '<div class="none"><b>No price history yet</b><p>A line appears here once the daily feed has saved more than one day.</p></div>'}</section>
<section><div class="sh"><h2>Each market</h2></div>${table('hb', [['Market', 'l'], 'Usual price', 'Lowest listing', 'Listing against usual', 'Date'], Object.keys(MARKETS).filter(m => q[m]).map(m => { const u = p.urls?.[m], safe = /^https:\/\//.test(u || ''); return `<tr><td class="nm">${safe ? `<a href="${esc(u)}" target="_blank" rel="noopener">${MARKETS[m].name}</a>` : MARKETS[m].name}<small>${MARKETS[m].region}</small></td><td>${cash(inCur(q[m].price, m))}<small>${MARKETS[m].cur !== S.cur ? cash(q[m].price, MARKETS[m].cur) : ''}</small></td><td>${q[m].low ? cash(inCur(q[m].low, m)) : '–'}</td><td>${q[m].low ? pct((q[m].low / q[m].price - 1) * 100, 0) : '–'}</td><td>${dm(q[m].date)}</td></tr>`; }), 'Prices by market')}</section>
<section><div class="sh"><h2>Routes after costs</h2><a href="#sealed-arbitrage">Change the costs</a></div>${r.r.length ? table('hb', [['Route', 'l'], 'Landed cost', 'After fees', 'Profit', 'Return'], r.r.slice(0, 6).map(x => `<tr><td class="l"><button type="button" class="tl" data-route="${esc(id)}|${x.from}|${x.to}">${MARKETS[x.from].name} to ${MARKETS[x.to].name}</button>${x.check ? ' <span class="flag">Check</span>' : ''}</td><td>${cash(x.landed)}</td><td>${cash(x.net)}</td><td>${cash(x.profit)}</td><td>${chg(x.roi)}</td></tr>`), 'Routes') : '<p class="q">Needs a price in a second market.</p>'}</section></div>
<aside><section class="verdict"><h2>Our trial call</h2><p>${tag(a.call)}${a.checks === null ? '' : `<b>${of4(a.checks)}<small> buy checks</small></b>`}</p><p class="q">${esc(a.why)}</p><ul class="fac">${a.reasons.map(x => `<li>${esc(x)}</li>`).join('')}</ul><p class="q">Tested once, not proven. <a href="#sealed-record">See the track record</a></p></section>
<section><h2>Price</h2>${kv([['7 days', chg(a.price.chg7)], ['30 days', chg(a.price.chg30)], ['90 days', chg(a.price.chg90)], ['1 year', chg(a.price.chg365)], ['Highest in a year', c(a.price.high)], ['Lowest in a year', c(a.price.low)], ['90-day average', c(a.price.avg90)], ['Yearly swing', a.price.vol === null ? '–' : n0(a.price.vol) + '%']])}</section>
<section><h2>Supply and demand</h2>${kv([['Listings', n0(a.activity.listings)], ['Listings, 30 days', chgFlip(a.activity.supply30)], ['Sold a day', n1(a.activity.soldDay)], ['Sales trend', chg(a.activity.demand)], ['Days of stock', n0(a.activity.stock)]])}</section></aside></div>`;
};
const drawItem = id => { const b = $('c-item'); if (!b) return; const r = rows.find(x => x.id === id), m = r.a.market, h = cut(DS.history[id][m], S.range), a = cut(DS.activity[id] || [], S.range), k = v => convert(v, r.a.price.cur, S.cur, DS.fx);
  const wk = (i, sum) => { const o = []; for (let j = a.length; j >= 7; j -= 7) { const s = a.slice(j - 7, j).filter(x => x[i] !== null); if (s.length) { const t = s.reduce((n, x) => n + x[i], 0); o.unshift([toDay(s.at(-1)[0]), sum ? t : t / s.length]); } } return o; }, sup = wk(1), sold = wk(2, true);
  panes(b, [{ title: `Price on ${MARKETS[m].name}`, kind: 'line', h: 230, fmt: (v, x) => cash(v, S.cur, x), series: [{ name: 'Price', color: '#C98A00', pts: h.map(p => [toDay(p[0]), k(p[1])]) }] }, ...(sup.length ? [{ title: 'Listings, weekly average', kind: 'bar', h: 74, fmt: v => n0(v), series: [{ name: 'Listings', color: '#111111', pts: sup }] }] : []), ...(sold.length ? [{ title: 'Sold each week', kind: 'bar', h: 74, fmt: v => n0(v), series: [{ name: 'Sold', color: '#8A8A8A', pts: sold }] }] : [])], `${name(id)}, price${sup.length ? ', listings and sales' : ''}`); };

/* ---------- feeds ---------- */
const FEEDS = [
  ['tcgcsv', 'TCGCSV', 'TCGplayer prices, US', 'Free, no key. Once a day', 'Built in'],
  ['cardmarket', 'Cardmarket price guide', 'Cardmarket prices, Europe', 'Free daily file, no key', 'Built in'],
  ['tcggraph', 'TCGGraph', 'Both of the above with history from October 2025', 'From $29 a month', 'Add a key'],
  ['ebay', 'eBay Browse', 'Listing counts and lowest listings, UK', 'Free developer key', 'Add a key'],
  ['csv', 'CSV files', 'Any market, and sales', 'Free', 'Add a file']];
const feeds = () => { const st = Object.fromEntries((real?.sources || []).map(s => [s.id, s]));
  return head('Data feeds', 'Where the figures come from, and how to connect more') + `<section>${table('hb fd', [['Feed', 'l'], ['What it brings', 'l'], ['Cost', 'l'], ['Status', 'l'], 'Products', 'Last read'], FEEDS.map(([id, n, w, c, s]) => { const x = st[id]; return `<tr><td class="l"><b>${n}</b></td><td class="l">${w}</td><td class="l">${c}</td><td class="l"><span class="dot2 ${x?.ok ? 'on' : x ? 'bad' : ''}"></span>${x ? (x.ok ? 'Connected' : esc(x.error || 'Failed')) : s}</td><td>${x?.products ?? '–'}</td><td>${dm(x?.at)}</td></tr>`; }), 'Data feeds')}
<p class="q">Cardmarket and TCGplayer are not giving out new API keys (their help pages, read 24 December 2026), so the hub reads their prices through the feeds above. The setup steps are in <b>feeds/README.md</b> in the repository.</p></section>
<section><div class="sh"><h2>Add your own data</h2>${S.csv ? '<button type="button" class="bt" data-forget>Remove my data</button>' : ''}</div><p class="q">Paste rows or choose a CSV file. It stays in this browser and nothing is sent anywhere. The first line names the columns: ${COLUMNS.map(c => `<code>${c}</code>`).join(' ')}. Only date, product, market and price are needed. Market is tcgplayer, cardmarket, ebayuk or japan, and each price is in that market’s own currency.</p>
<label class="sr" for="csv">CSV rows</label><textarea id="csv" rows="7" spellcheck="false">${esc(S.csv || `date,product,game,type,market,price,low,listings,sold\n2026-12-01,My booster box,Pokémon,Booster box,tcgplayer,160,149,82,3\n2026-12-01,My booster box,Pokémon,Booster box,cardmarket,118,109,,\n2026-12-24,My booster box,Pokémon,Booster box,tcgplayer,171,158,70,4\n2026-12-24,My booster box,Pokémon,Booster box,cardmarket,121,112,,`)}</textarea><div class="fl"><button type="button" class="bt go" data-csv>Use this data</button><label class="bt file">Choose a file<input type="file" id="csvf" accept=".csv,text/csv,text/plain" class="sr"></label></div><div id="csv-out" role="status"></div></section>`; };
const takeCsv = text => { const r = fromCsv(text, real?.fx || DS.fx), out = $('csv-out'); if (r.ds) { S.csv = text; keep.set('csv', text); S.mode = 'mine'; keep.set('mode', 'mine'); use(); shell(); } out.innerHTML = `<p>${r.ds ? `Read ${r.rows} rows for ${r.ds.products.length} ${r.ds.products.length === 1 ? 'product' : 'products'}. <a href="#sealed">Open the overview</a>` : 'Nothing was added.'}</p>${r.errors.map(e => `<p class="dn">${esc(e)}</p>`).join('')}`; };

/* ---------- moving around ---------- */
const VIEWS = { '': [overview, drawIndex], screener: [screener, () => { conds(); $('grid') && grid(); }], arbitrage: [arbitrage, () => $('rt-l') && drawRoutes()], supply: [supply, drawSupply], compare: [compare, drawCompare], record: [record], feeds: [feeds] };
let seen = null, asked = false;
/* the price file is large, so it is fetched the first time someone opens the hub */
const fetchOnce = () => { if (!asked) { asked = true; load(d => got(d)).then(d => got(d)); } };
const show = keepScroll => {
  const h = location.hash.slice(1); if (h !== 'sealed' && !h.startsWith('sealed-')) { seen = null; return; } fetchOnce();
  const k = h.slice(7), it = k.startsWith('item-') ? k.slice(5) : null, v = VIEWS[it ? 'x' : k] || (it ? null : VIEWS['']);
  shell(); page.innerHTML = it ? item(it) : v[0](); if (it) drawItem(it); else v[1]?.();
  hub.querySelectorAll('.rail a').forEach(a => { const on = a.getAttribute('href') === '#' + (it ? 'sealed-screener' : h); on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); if (on && innerWidth < 960) a.parentElement.scrollLeft = a.offsetLeft - 60; });
  if (seen !== h) { if (!keepScroll) { wide(); const to = () => location.hash.slice(1) === h && scrollTo({ top, behavior: 'instant' }), top = window.pageTop || 0; to(); if (top) requestAnimationFrame(() => requestAnimationFrame(to)); } seen = h; }
};
/* redraw after a change, and put the focus back where it was */
const again = () => { const id = document.activeElement?.id, d = document.activeElement?.dataset, k = d && Object.keys(d)[0], v = k && d[k]; const x = page.querySelector('.tw')?.scrollLeft; show(true); if (x) page.querySelector('.tw').scrollLeft = x; (id && $(id) || k && hub.querySelector(`[data-${k}="${CSS.escape(v)}"]`))?.focus({ preventScroll: true }); };
const setPath = (o, path, v) => { const p = path.split('.'); const l = p.pop(); p.reduce((a, k) => a[k], o)[l] = v; };

hub.addEventListener('click', e => {
  const b = e.target.closest('button,a'); if (!b || b.tagName === 'A') return; const d = b.dataset;
  if (d.mode) { S.mode = d.mode; keep.set('mode', S.mode); S.cmp = []; S.pick = null; S.where = []; S.game = 'All games'; S.type = 'All types'; S.call = 'All calls'; use(); if (location.hash.startsWith('#sealed-item-')) location.hash = '#sealed-screener'; else again(); }
  else if (d.cur) { S.cur = d.cur; keep.set('cur', S.cur); calc(); again(); }
  else if (d.star) { S.stars = S.stars.includes(d.star) ? S.stars.filter(x => x !== d.star) : [...S.stars, d.star]; keep.set('stars', S.stars); b.setAttribute('aria-pressed', S.stars.includes(d.star)); if (S.only && $('grid')) grid(); }
  else if (d.sort) { if (S.sort === d.sort) S.dir *= -1; else { S.sort = d.sort; S.dir = d.sort === 'name' || d.sort === 'call' ? 1 : -1; } const x = page.querySelector('.tw').scrollLeft; grid(); page.querySelector('.tw').scrollLeft = x; page.querySelector(`[data-sort="${d.sort}"]`)?.focus({ preventScroll: true }); }
  else if (d.full) { S.full[d.full] = true; const x = scrollY; again(); scrollTo(0, x); }
  else if (d.set) { S.set = d.set; again(); } else if (d.idx) { S.idx = +d.idx; again(); } else if (d.range) { S.range = +d.range; again(); }
  else if (d.route) { S.pick = d.route; if ($('rt-d')) { drawRoutes(); if (innerWidth < 960) $('rt-d').scrollIntoView({ block: 'start' }); } else location.hash = '#sealed-arbitrage'; }
  else if (d.drop) { S.cmp = S.cmp.filter(x => x !== d.drop); if (!S.cmp.length) calc(); again(); }
  else if (d.cmp) { S.cmp = [d.cmp, ...S.cmp.filter(x => x !== d.cmp)].slice(0, 4); location.hash = '#sealed-compare'; }
  else if (d.reset) { if (d.reset === 'costs') S.costs = structuredClone(COSTS); else S.rule = structuredClone(RULE); keep.set(d.reset === 'rule' ? 'rule1' : d.reset, null); calc(); again(); }
  else if ('wadd' in d) { S.where.push({ k: 'chg30', op: '≥', v: '' }); conds(); $('w-k' + (S.where.length - 1)).focus(); }
  else if (d.wx) { S.where.splice(+d.wx, 1); conds(); grid(); page.querySelector('[data-wadd]').focus(); }
  else if ('clear' in d) { Object.assign(S, { game: 'All games', type: 'All types', call: 'All calls', find: '', only: false, where: [] }); again(); }
  else if ('csv' in d) takeCsv($('csv').value);
  else if ('forget' in d) { S.csv = ''; keep.set('csv', ''); S.mode = 'real'; keep.set('mode', 'real'); use(); again(); }
  else if ('copy' in d) { const q = v => /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v, cols = live([...new Set(Object.values(SETS).flat())]); const text = [['Product', 'Game', 'Type', ...cols.map(k => C[k][0])].map(q).join(','), ...screen().map(r => [r.p.name, r.p.game, r.p.type, ...cols.map(k => k === 'call' ? CALLS[r.call] : r[k] === null ? '' : (+r[k]).toFixed(2))].map(q).join(','))].join('\n'); (navigator.clipboard?.writeText(text) ?? Promise.reject()).then(() => b.textContent = 'Copied', () => b.textContent = 'Copying is blocked here'); setTimeout(() => b.isConnected && (b.textContent = 'Copy as CSV'), 2500); }
});
hub.addEventListener('change', e => {
  const t = e.target, d = t.dataset;
  if (t.id === 's-game' || t.id === 'a-game') { S.game = t.value; t.id === 's-game' ? grid() : drawRoutes(); } else if (t.id === 's-type') { S.type = t.value; grid(); } else if (t.id === 's-call') { S.call = t.value; grid(); } else if (t.id === 's-only') { S.only = t.checked; grid(); }
  else if (t.id === 'a-buy') { S.buyIn = t.value; S.pick = null; drawRoutes(); } else if (t.id === 'a-sell') { S.sellIn = t.value; S.pick = null; drawRoutes(); } else if (t.id === 'a-plus') { S.plus = t.checked; drawRoutes(); }
  else if (t.id === 'a-safe') { S.safe = t.checked; drawRoutes(); } else if (t.id === 'c-add') { if (t.value) { S.cmp = [...S.cmp, t.value].slice(0, 4); again(); } } else if (t.id === 'k-vat') { S.costs.vatBack = t.checked; keep.set('costs', S.costs); calc(); drawRoutes(); }
  else if (d.wk) { S.where[+d.wk].k = t.value; grid(); } else if (d.wo) { S.where[+d.wo].op = t.value; grid(); }
  else if (d.rule) { const v = parseFloat(t.value); if (isFinite(v)) { setPath(S.rule, d.rule, d.rule === 'minMoves' ? v / 100 : v); keep.set('rule1', S.rule); calc(); again(); } }
  else if (t.id === 'csvf' && t.files[0]) t.files[0].text().then(x => { $('csv').value = x; takeCsv(x); });
});
hub.addEventListener('input', e => {
  const t = e.target, d = t.dataset;
  if (t.id === 's-find') { S.find = t.value; grid(); } else if (d.wv) { S.where[+d.wv].v = t.value; grid(); }
  else if (d.cost) { const v = parseFloat(t.value); if (isFinite(v) && v >= 0 && !(d.cost.startsWith('sell.') && v >= 100)) { setPath(S.costs, d.cost, d.cost === 'units' ? Math.max(1, v) : v); keep.set('costs', S.costs); calc(); drawRoutes(); } }
  else if (t.id === 'hq') hits(t.value);
});

/* product search */
let sel = 0, found = [];
const hits = q => { const u = $('hits'), s = q.trim(); found = s ? rows.filter(r => match(r, s)).slice(0, 8) : []; sel = 0; u.hidden = !s; $('hq').setAttribute('aria-expanded', !!s); u.innerHTML = found.length ? found.map((r, i) => `<li role="option" id="h${i}" aria-selected="${i === sel}" data-hit="${esc(r.id)}"><span>${esc(r.p.name)}</span><small>${esc(r.p.game)}</small></li>`).join('') : '<li class="nohit">No product by that name</li>'; found.length ? $('hq').setAttribute('aria-activedescendant', 'h0') : $('hq').removeAttribute('aria-activedescendant'); };
const open = id => { $('hq').value = ''; hits(''); location.hash = '#sealed-item-' + id; };
$('hq').addEventListener('keydown', e => { if (e.key === 'Escape') { $('hq').value = ''; hits(''); } else if (e.key === 'Enter' && found[sel]) { e.preventDefault(); open(found[sel].id); } else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && found.length) { e.preventDefault(); sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + found.length) % found.length; [...$('hits').children].forEach((l, i) => l.setAttribute('aria-selected', i === sel)); $('hq').setAttribute('aria-activedescendant', 'h' + sel); } });
$('hits').addEventListener('pointerdown', e => { const l = e.target.closest('[data-hit]'); if (l) { e.preventDefault(); open(l.dataset.hit); } });
$('hq').addEventListener('blur', () => { $('hits').hidden = true; $('hq').setAttribute('aria-expanded', false); });

const got = d => { real = d; loaded = true; if (S.mode !== 'demo') { use(); if (document.activeElement?.closest?.('#page input,#page textarea,#page select')) shell(); else again(); } };
/* a table wider than the screen says so, and fades at the edge while there is more to see */
const edge = t => t.classList.toggle('more', t.scrollWidth - t.clientWidth - t.scrollLeft > 4);
const wide = () => page.querySelectorAll('.tw').forEach(t => { const on = t.scrollWidth > t.clientWidth + 16, p = t.previousElementSibling, has = p?.classList.contains('swipe'); if (on && !has) t.insertAdjacentHTML('beforebegin', '<p class="swipe">Swipe or scroll sideways to see every column</p>'); else if (!on && has) p.remove(); edge(t); });
new MutationObserver(wide).observe(page, { childList: true, subtree: true }); new ResizeObserver(wide).observe(page);
page.addEventListener('scroll', e => e.target.classList?.contains('tw') && edge(e.target), { capture: true, passive: true });

use(); addEventListener('hashchange', () => show()); show();
