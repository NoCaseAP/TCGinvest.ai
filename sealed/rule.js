// tcginvest.ai buy, sell, hold and ignore rules, version 1 (24 December 2026).
// All changes are percentages: 12 means +12%. Any input may be null.
// Thresholds were chosen on US prices from February 2024 to December 2025, then tested once on 2026.
// Result: buys lost less than buying everything, but still lost money after fees over 26 weeks (mean -5.1%, 39% in profit).
// Products marked sell rose less than the rest, but most still rose. Do not show these calls as proven.

export const RULE = {
  version: '1.0',
  confidence: 'trial',                  // tested once, not proven
  minPrice: { sealed: 50, grail: 250 }, // US dollars. Below this, fees and postage take too much.
  minMoves: 0.5,                        // market price changed in at least half of the last 13 weeks
  buy: {
    kinds: ['sealed'],                  // no buy rule for grails covered its costs in the 2024 to 2025 data
    chg30: 1, chg90: 5,                 // rising over both 30 and 90 days
    gapMin: -5, gapMax: 10,             // cheapest listing close to the market price
    minAge: 180, maxAge: 1100,          // days since release: about 6 months to 3 years
  },
  sell: { chg30: -2, chg90: -5, gap: -7 }, // falling over both, with sellers undercutting
  hold: { chg90: 5 },
  // Supply and sales limits are judgement, not tested: no past figures exist yet.
  // They can only turn a BUY or SELL into a HOLD, never create a call.
  supply: { buyMaxSupply30: 10, buyMinDemand: -15, buyMaxStock: 180, sellMaxSupply30: -10, sellMinDemand: 15 },
};

const ok = (v) => typeof v === 'number' && Number.isFinite(v);
const pct = (v) => `${Math.abs(v).toFixed(Math.abs(v) < 10 ? 1 : 0)}%`;
const move = (v) => (v >= 0 ? `up ${pct(v)}` : `down ${pct(v)}`);

// moves is the share (0 to 1) of the last 13 weekly prices that differ from the week before.
// score is the share of the four buy checks passed (0 to 100). It is not a probability.
// inputs: kind ('sealed' or 'grail'), price, chg30, chg90, lowGap, moves, released ('YYYY-MM-DD'),
// asOf ('YYYY-MM-DD', defaults to today), and supply30, demand, stock when known.
export function decide(inputs, settings = RULE) {
  const s = settings;
  const { price, chg30, chg90, lowGap, moves, supply30, demand, stock } = inputs;
  const kind = inputs.kind === 'grail' ? 'grail' : 'sealed';
  const done = (call, why, reasons = [], score = null) =>
    ({ call, score, why, reasons, confidence: s.confidence });

  const needed = { price, 'the 30-day change': chg30, 'the 90-day change': chg90, 'the lowest listing': lowGap, 'how often the price moves': moves };
  const missing = Object.keys(needed).filter((k) => !ok(needed[k]));
  if (missing.length) return done('none', 'Not enough data for a call yet.', [`Missing: ${missing.join(', ')}.`]);

  if (price < s.minPrice[kind]) return done('ignore', 'Too cheap for a trade to cover its fees.', [`Price is under $${s.minPrice[kind]}.`], 0);
  if (moves < s.minMoves) return done('ignore', 'Trades too rarely for its price to be trusted.', [`The market price changed in ${Math.round(moves * 100)}% of the last 13 weeks.`], 0);

  const time = Date.parse(inputs.asOf ?? new Date().toISOString().slice(0, 10)) - Date.parse(inputs.released);
  const age = Number.isFinite(time) ? time / 864e5 : null;
  const b = s.buy;
  const checks = [
    [chg30 >= b.chg30, `Price is ${move(chg30)} over 30 days.`],
    [chg90 >= b.chg90, `Price is ${move(chg90)} over 90 days.`],
    [lowGap >= b.gapMin && lowGap <= b.gapMax, `The cheapest listing is ${pct(lowGap)} ${lowGap >= 0 ? 'above' : 'below'} the market price.`],
    [age !== null && age >= b.minAge && age <= b.maxAge, age === null ? 'Release date is unknown.' : age < 0 ? 'Not released yet.' : `Released ${(age / 365).toFixed(1)} years ago.`],
  ];
  const reasons = checks.map((c) => c[1]);
  const score = Math.round((100 * checks.filter((c) => c[0]).length) / checks.length);
  const x = s.supply;

  if (b.kinds.includes(kind) && checks.every((c) => c[0])) {
    const stop = [];
    if (ok(supply30) && supply30 >= x.buyMaxSupply30) stop.push(`Copies for sale are ${move(supply30)} in 30 days.`);
    if (ok(demand) && demand <= x.buyMinDemand) stop.push(`Daily sales are ${move(demand)}.`);
    if (ok(stock) && stock >= x.buyMaxStock) stop.push(`There are ${Math.round(stock)} days of stock on sale.`);
    if (stop.length) return done('hold', 'Price is rising, but supply or sales point the other way.', [...reasons, ...stop], score);
    return done('buy', 'Rising steadily, and still on sale near the market price.', reasons, score);
  }
  if (chg30 <= s.sell.chg30 && chg90 <= s.sell.chg90 && lowGap <= s.sell.gap) {
    const tight = ok(supply30) && supply30 <= x.sellMaxSupply30 && ok(demand) && demand >= x.sellMinDemand;
    if (tight) return done('hold', 'Price is falling, but copies are selling faster and running down.', reasons, score);
    return done('sell', 'Falling for three months, and sellers are undercutting each other.', reasons, score);
  }
  if (chg90 >= s.hold.chg90) return done('hold', 'Rising, but not a clean moment to buy more.', reasons, score);
  return done('ignore', 'No clear trend, so fees would likely eat any gain.', reasons, score);
}
