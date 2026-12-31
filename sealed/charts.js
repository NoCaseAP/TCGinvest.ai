/* Charts for the sealed hub: stacked panes that share one time axis and one crosshair, and a scatter plot.
   Two measures with different scales get two panes, never two axes on one plot. */
import { fromDay } from './engine.js';

const NS = 'http://www.w3.org/2000/svg';
const el = (t, a = {}, text) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); if (text !== undefined) e.textContent = text; return e; };
const steps = (lo, hi, n) => { const raw = (hi - lo) / n || 1, p = 10 ** Math.floor(Math.log10(raw)), s = [1, 2, 2.5, 5, 10].find(x => x * p >= raw) * p, out = []; for (let v = Math.ceil(lo / s) * s; v <= hi + s * 1e-6; v += s) out.push(+v.toFixed(10)); return out; };
const dayText = (d, o) => new Date(d * 864e5).toLocaleDateString('en-GB', { timeZone: 'UTC', ...o });
const watchers = new WeakMap();
const redraw = (box, draw) => { watchers.get(box)?.disconnect(); let w = 0; const ro = new ResizeObserver(() => { const n = box.clientWidth; if (n && n !== w) { w = n; draw(n); } }); watchers.set(box, ro); ro.observe(box); };
const tip = box => { const t = document.createElement('div'); t.className = 'tip'; t.hidden = true; box.append(t); return t; };
const fill = (t, head, rows) => { t.replaceChildren(); const h = document.createElement('p'); h.textContent = head; t.append(h);
  for (const [name, val, color] of rows) { const r = document.createElement('div'), k = document.createElement('i'), v = document.createElement('b'), n = document.createElement('span'); k.style.background = color; v.textContent = val; n.textContent = name; r.append(k, v, n); t.append(r); } };
const place = (t, box, x) => { t.hidden = false; const w = t.offsetWidth; t.style.transform = `translate(${Math.max(0, Math.min(box.clientWidth - w, x > box.clientWidth / 2 ? x - w - 14 : x + 14))}px,8px)`; };

/* panes: [{title, kind: 'line' | 'bar', h, fmt, base, series: [{name, color, pts: [[day, value], ...]}]}] */
export const panes = (box, list, label) => {
  redraw(box, W => {
    box.replaceChildren(); box.classList.add('chart');
    const all = list.flatMap(p => p.series.flatMap(s => s.pts)); if (!all.length) return;
    const x0 = Math.min(...all.map(p => p[0])), x1 = Math.max(...all.map(p => p[0])), named = list.some(p => p.kind === 'line' && p.series.length > 1);
    const R = named && W > 560 ? 104 : 12, L = 54, gap = 34, H = list.reduce((s, p) => s + p.h + gap, 0) + 22;
    const X = d => L + (d - x0) / (x1 - x0 || 1) * (W - L - R);
    const svg = el('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: 'img', tabindex: 0, 'aria-label': label + '. Use the left and right arrow keys to read each date.' });
    let top = 0; const dots = [];
    for (const p of list) {
      const y0 = top + gap - 8, y1 = y0 + p.h, vals = p.series.flatMap(s => s.pts.map(q => q[1]));
      let lo = p.kind === 'bar' ? 0 : Math.min(...vals), hi = Math.max(...vals); if (p.kind !== 'bar') { const m = (hi - lo || hi * .1) * .08; lo -= m; hi += m; } if (hi === lo) hi = lo + 1;
      const Y = v => y1 - (v - lo) / (hi - lo) * (y1 - y0);
      svg.append(el('text', { x: 0, y: top + 13, class: 'pt' }, p.title));
      for (const v of steps(lo, hi, p.h > 140 ? 5 : 2)) { const y = Y(v); if (y < y0 - 1) continue; svg.append(el('line', { x1: L, x2: W - R, y1: y, y2: y, class: 'gr' }), el('text', { x: L - 8, y: y + 4, 'text-anchor': 'end' }, p.fmt(v, true))); }
      if (p.base !== undefined && p.base > lo && p.base < hi) svg.append(el('line', { x1: L, x2: W - R, y1: Y(p.base), y2: Y(p.base), class: 'zero' }));
      const ends = [];
      for (const s of p.series) {
        if (!s.pts.length) continue;
        if (p.kind === 'bar') { const bw = Math.max(1, Math.min(18, (W - L - R) / s.pts.length - 2)); svg.append(el('path', { fill: s.color, d: s.pts.map(q => { const x = Math.max(L, Math.min(W - R - bw, X(q[0]) - bw / 2)), y = Y(q[1]); return `M${x.toFixed(1)} ${y1}V${y.toFixed(1)}h${bw.toFixed(1)}V${y1}Z`; }).join('') })); }
        else {
          svg.append(el('path', { class: 'ln', stroke: s.color, d: 'M' + s.pts.map(q => X(q[0]).toFixed(1) + ' ' + Y(q[1]).toFixed(1)).join('L') }));
          ends.push([Y(s.pts.at(-1)[1]), s]);
          const c = el('circle', { r: 4.5, fill: s.color, class: 'dot', visibility: 'hidden' }); dots.push([c, s, Y]);
        }
      }
      if (R > 50) { ends.sort((a, b) => a[0] - b[0]); let last = -99; for (const [y, s] of ends) { last = Math.max(y, last + 15); svg.append(el('rect', { x: W - R + 8, y: last - 1, width: 10, height: 3, fill: s.color }), el('text', { x: W - R + 23, y: last + 4, class: 'nm' }, s.name.length > 13 ? s.name.slice(0, 12) + '…' : s.name)); } }
      top = y1 + 8;
    }
    const span = x1 - x0, n = Math.max(2, Math.floor((W - L - R) / 110));
    for (let i = 0; i <= n; i++) { const d = Math.round(x0 + span * i / n); svg.append(el('text', { x: X(d), y: H - 6, 'text-anchor': i === 0 ? 'start' : i === n ? 'end' : 'middle' }, dayText(d, span > 200 ? { month: 'short', year: 'numeric' } : { day: 'numeric', month: 'short' }))); }
    const cross = el('line', { y1: 18, y2: H - 22, class: 'cross', visibility: 'hidden' }); svg.append(cross, ...dots.map(d => d[0]));
    box.append(svg);
    if (named) { const k = document.createElement('p'); k.className = 'key'; for (const s of list.find(p => p.series.length > 1).series) { const a = document.createElement('span'), i = document.createElement('i'); i.style.background = s.color; a.append(i, s.name); k.append(a); } box.prepend(k); if (R > 50) k.classList.add('sr'); }
    const t = tip(box), days = [...new Set(all.map(p => p[0]))].sort((a, b) => a - b); let at = days.length - 1;
    const near = (pts, d) => { let b = null; for (const q of pts) if (!b || Math.abs(q[0] - d) < Math.abs(b[0] - d)) b = q; return b && Math.abs(b[0] - d) <= 16 ? b : null; };
    const show = i => { at = Math.max(0, Math.min(days.length - 1, i)); const d = days[at], x = X(d); cross.setAttribute('x1', x); cross.setAttribute('x2', x); cross.setAttribute('visibility', 'visible');
      for (const [c, s, Y] of dots) { const q = near(s.pts, d); if (q) { c.setAttribute('cx', X(q[0])); c.setAttribute('cy', Y(q[1])); } c.setAttribute('visibility', q ? 'visible' : 'hidden'); }
      fill(t, dayText(d, { day: 'numeric', month: 'short', year: 'numeric' }), list.flatMap(p => p.series.map(s => { const q = near(s.pts, d); return [s.name, q ? p.fmt(q[1]) : 'No figure', s.color]; }))); place(t, box, x); };
    const hide = () => { t.hidden = true; cross.setAttribute('visibility', 'hidden'); dots.forEach(d => d[0].setAttribute('visibility', 'hidden')); };
    const move = e => { const d = x0 + (e.clientX - svg.getBoundingClientRect().left - L) / (W - L - R) * (x1 - x0); let lo = 0, hi = days.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (days[m] < d) lo = m; else hi = m; } show(Math.abs(days[lo] - d) < Math.abs(days[hi] - d) ? lo : hi); };
    svg.addEventListener('pointermove', move); svg.addEventListener('pointerdown', move); svg.addEventListener('pointerleave', hide); svg.addEventListener('blur', hide);
    svg.addEventListener('keydown', e => { const k = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (k) { e.preventDefault(); show(at + k * Math.max(1, Math.round(days.length / 80))); } });
  });
};

/* points: [{id, name, x, y, color, rows: [[label, value], ...]}]; the right-hand notes name what each side means */
export const scatter = (box, pts, o) => {
  redraw(box, W => {
    box.replaceChildren(); box.classList.add('chart'); if (!pts.length) return;
    const H = Math.min(400, Math.max(300, W * .5)), L = 54, R = 16, T = 24, B = 44, ext = k => { const v = Math.max(15, ...pts.map(p => Math.abs(p[k]))) * 1.12; return [-v, v]; };
    const [x0, x1] = ext('x'), [y0, y1] = ext('y'), X = v => L + (v - x0) / (x1 - x0) * (W - L - R), Y = v => H - B - (v - y0) / (y1 - y0) * (H - B - T);
    const svg = el('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: 'group', 'aria-label': o.label });
    svg.append(el('rect', { x: L, y: T, width: X(0) - L, height: Y(0) - T, class: 'quad' }));
    for (const v of steps(x0, x1, W > 600 ? 8 : 4)) svg.append(el('line', { x1: X(v), x2: X(v), y1: T, y2: H - B, class: v ? 'gr' : 'zero' }), el('text', { x: X(v), y: H - B + 18, 'text-anchor': 'middle' }, o.fmt(v)));
    for (const v of steps(y0, y1, 6)) svg.append(el('line', { x1: L, x2: W - R, y1: Y(v), y2: Y(v), class: v ? 'gr' : 'zero' }), el('text', { x: L - 8, y: Y(v) + 4, 'text-anchor': 'end' }, o.fmt(v)));
    svg.append(el('text', { x: L + 10, y: T + 18, class: 'pt' }, o.corner), el('text', { x: W - R, y: H - 6, 'text-anchor': 'end' }, o.xName), el('text', { x: 0, y: 12 }, o.yName));
    const t = tip(box), used = [];
    for (const p of [...pts].sort((a, b) => (a.x - a.y) - (b.x - b.y))) {
      const x = X(p.x), y = Y(p.y), g = el('a', { href: p.href, class: 'pnt', 'aria-label': `${p.name}. ${p.rows.map(r => r.join(' ')).join(', ')}` });
      g.append(el('circle', { cx: x, cy: y, r: 15, fill: 'transparent' }), el('circle', { cx: x, cy: y, r: 5.5, fill: p.color, class: 'dot' }));
      const w = p.name.length * 6.6, left = x + 10 + w > W - R, bx = left ? x - 10 - w : x + 10, hit = used.some(u => bx < u[0] + u[2] + 4 && bx + w + 4 > u[0] && Math.abs(y - u[1]) < 15) || pts.some(q => q !== p && X(q.x) > bx - 5 && X(q.x) < bx + w + 5 && Math.abs(Y(q.y) - y) < 11);
      if (!hit && W > 520) { used.push([bx, y, w]); g.append(el('text', { x: left ? x - 10 : x + 10, y: y + 4, 'text-anchor': left ? 'end' : 'start', class: 'nm' }, p.name)); }
      const show = () => { fill(t, p.name, p.rows.map(r => [r[0], r[1], p.color])); place(t, box, x); }, hide = () => t.hidden = true;
      g.addEventListener('pointerenter', show); g.addEventListener('focus', show); g.addEventListener('pointerleave', hide); g.addEventListener('blur', hide); svg.append(g);
    }
    box.append(svg);
  });
};
export const isoDay = fromDay;
