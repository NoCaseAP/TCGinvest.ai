/* The demo data set. Every set name and every figure is invented, so nobody can mistake a call here for a view on a
   real product. It is generated the same way each time, and ends today, so all the screens can be seen working. */
import { fromDay } from './engine.js';

const SETS = [
  ['Pokémon', 'Ember Vault', 'Booster box', 165], ['Pokémon', 'Tidal Crown', 'Elite trainer box', 72], ['Pokémon', 'Hollow Moon', 'Booster box', 410], ['Pokémon', 'Glass Garden', 'Booster bundle', 38],
  ['One Piece', 'Iron Horizon', 'Booster box', 240], ['One Piece', 'Salt and Thunder', 'Booster box', 128], ['One Piece', 'Last Lantern', 'Booster box', 560], ['One Piece', 'Nine Harbours', 'Case', 1480],
  ['Riftbound', 'First Tremor', 'Booster box', 185], ['Riftbound', 'Ashen Court', 'Booster box', 104], ['Riftbound', 'Deepwell', 'Booster box', 96],
  ['Magic', 'Verdant Oath', 'Collector booster box', 335], ['Magic', 'Clockwork Siege', 'Play booster box', 142], ['Magic', 'Quiet Empire', 'Collector booster box', 720], ['Magic', 'Saltmarsh', 'Play booster box', 118]
];
const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

export const demo = (days = 540) => {
  const end = Math.floor(Date.now() / 864e5), fx = { date: fromDay(end), EUR: 1, USD: 1.07, GBP: .84, JPY: 173 };
  const ds = { demo: true, generatedAt: new Date().toISOString(), fx, products: [], quotes: {}, history: {}, activity: {}, sources: [] };
  SETS.forEach(([game, set, type, usd], i) => {
    const r = rng(i * 7919 + 2), g = () => (r() + r() + r() + r() - 2) * 1.2, id = 'demo-' + set.toLowerCase().replace(/[^a-z]+/g, '-');
    ds.products.push({ id, game, set, name: `${set} ${type.toLowerCase()}`, type, lang: 'English', released: fromDay(end - days - 60 - Math.round(r() * 500)), ids: {}, urls: {} });
    const base = 30 + r() * 160; let sup = base, press = 0, trend = Math.log(usd * .85), price = trend, us = [], act = [];
    const drift = (r() - .5) * .0016, phase = r() * 6.28, wave = 150 + r() * 130;
    for (let k = days; k >= 0; k--) {
      const t = days - k, tide = Math.sin(t / wave * 6.28 + phase);
      sup += (base * (1 - .5 * tide) - sup) * .035 + g() * base * .02; sup = Math.max(4, sup);
      const sold = Math.max(0, base / 38 * (1 + .45 * Math.sin(t / wave * 6.28 + phase + .9)) * (1 + g() * .5));
      press = press * .965 + (1 - sup / base) * .035;
      trend += drift + g() * .034; price = trend + press * .42 + g() * .004;
      us.push([fromDay(end - k), Math.exp(price)]); act.push([fromDay(end - k), Math.round(sup), Math.round(sold)]);
    }
    const now = us.at(-1)[1], bias = { tcgplayer: 1, cardmarket: .84 + r() * .3, ebayuk: .9 + r() * .3, japan: .6 + r() * .35 };
    /* sellers undercut when the price falls and hold firm when it rises */
    const gap = us.map((x, k) => Math.max(-.16, Math.min(.03, -.035 + (x[1] / us[Math.max(0, k - 30)][1] - 1) * .5 + g() * .008)));
    ds.history[id] = { tcgplayer: us.map((x, k) => [x[0], +x[1].toFixed(2), +(x[1] * (1 + gap[k])).toFixed(2)]) }; ds.activity[id] = act; ds.quotes[id] = {};
    for (const [m, cur] of [['tcgplayer', 'USD'], ['cardmarket', 'EUR'], ['ebayuk', 'GBP'], ['japan', 'JPY']]) {
      if (m === 'japan' && game === 'Riftbound') continue;
      const v = now / fx.USD * fx[cur] * bias[m], n = cur === 'JPY' ? 0 : 2;
      ds.quotes[id][m] = { date: fromDay(end), price: +v.toFixed(n), low: +(v * (m === 'tcgplayer' ? 1 + gap.at(-1) : .86 + r() * .1)).toFixed(n) };
      if (m !== 'tcgplayer') { let w = 1; ds.history[id][m] = us.map((x, k) => { w += (1 + .05 * Math.sin(k / 40 + i) - w) * .1; return [x[0], +(x[1] / fx.USD * fx[cur] * bias[m] * (k === us.length - 1 ? 1 : w)).toFixed(n)]; }); }
    }
  });
  return ds;
};
