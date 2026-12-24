// Turns a slides file into a swipeable preview and 1080x1350 PNGs in our brand.
// Usage: node build.js slides.html outdir
// slides.html holds an optional <style> and one <section class="slide black|white|gold"> per slide.
// Logo and "Swipe" are added here. Local images (src="..." or url(...)) are resolved
// next to slides.html and embedded, so carousel.html is one self-contained file.
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');

const [src, out] = process.argv.slice(2);
if (!src || !out) { console.error('Usage: node build.js slides.html outdir'); process.exit(1); }

const brand = f => path.join(__dirname, 'brand', f);
const mime = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', svg: 'image/svg+xml', woff2: 'font/woff2' };
const dataUri = f => {
  const type = mime[path.extname(f).slice(1).toLowerCase()];
  if (!type) throw new Error(`Unsupported file type: ${f}`);
  return `data:${type};base64,${fs.readFileSync(f).toString('base64')}`;
};
const isLocal = u => !/^(data:|https?:|#)/.test(u);
const embed = u => dataUri(path.resolve(path.dirname(src), u));

const slides = fs.readFileSync(src, 'utf8')
  .replace(/(\s(?:src|href)=")([^"]+)"/g, (m, a, u) => isLocal(u) ? `${a}${embed(u)}"` : m)
  .replace(/url\((['"]?)([^'")]+)\1\)/g, (m, q, u) => isLocal(u) ? `url(${embed(u)})` : m);

const logo = fs.readFileSync(brand('logo.svg'), 'utf8');
const html = `<!DOCTYPE html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Carousel preview</title>
<style>
@font-face{font-family:Lora;src:url(${dataUri(brand('lora.woff2'))});font-weight:400 700}
@font-face{font-family:Inter;src:url(${dataUri(brand('inter.woff2'))});font-weight:100 900}
body{margin:0;min-height:100vh;display:grid;place-content:center;background:#d9d9d9}
.track{display:flex;width:420px;overflow-x:auto;scroll-snap-type:x mandatory}
.track>*{scroll-snap-align:start}
${fs.readFileSync(brand('brand.css'), 'utf8')}
</style>
<div class="track" tabindex="0">${slides}</div>
<script>
const all=[...document.querySelectorAll('.slide')];
all.forEach((s,i)=>{
  s.insertAdjacentHTML('afterbegin',${JSON.stringify(`<div class="brand"><span class="tile">${logo}</span><span>tcginvest<b>.</b>ai</span></div>`)});
  if(i<all.length-1)s.insertAdjacentHTML('beforeend','<div class="swipe">Swipe<svg viewBox="0 0 24 12" fill="none" stroke="currentColor" stroke-width="2"><path d="M0 6h22M17 1l5 5-5 5"/></svg></div>');
});
</script></html>`;

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const file = path.resolve(out, 'carousel.html');
  fs.writeFileSync(file, html);
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 420, height: 525 }, deviceScaleFactor: 1080 / 420 });
  await page.goto('file://' + file);
  await page.evaluate(() => document.fonts.ready);

  // Text that leaves its slide, or that something else sits on top of, is a mistake.
  // Mark deliberate bleeds with data-bleed.
  const problems = await page.evaluate(() => [...document.querySelectorAll('.slide')].flatMap((s, i) => {
    s.scrollIntoView({ inline: 'start' });
    const box = s.getBoundingClientRect(), found = [], lines = [];
    const fixed = [...s.querySelectorAll('.brand,.swipe')].map(e => e.getBoundingClientRect());
    const walk = document.createTreeWalker(s, NodeFilter.SHOW_TEXT);
    for (let n; (n = walk.nextNode());) {
      if (!n.data.trim() || n.parentElement.closest('.brand,.swipe,style,[data-bleed]')) continue;
      const range = document.createRange(); range.selectNodeContents(n);
      for (const r of range.getClientRects()) {
        const text = n.data.trim().slice(0, 40);
        if (r.left < box.left + 20 || r.right > box.right - 20 || r.top < box.top + 20 || r.bottom > box.bottom - 20)
          found.push(`slide ${i + 1}: "${text}" is within 20px of the edge or cut off`);
        const el = n.parentElement;
        const covered = [r.left + 2, (r.left + r.right) / 2, r.right - 2].some(x => [.3, .5, .75].some(y => {
          const top = document.elementFromPoint(x, r.top + r.height * y);
          return top && !el.contains(top) && !top.contains(el);
        }));
        if (covered) found.push(`slide ${i + 1}: "${text}" is covered by something`);
        if (lines.some(o => o.el !== el && !o.el.contains(el) && !el.contains(o.el) && r.left < o.r.right && r.right > o.r.left && r.top + 4 < o.r.bottom && r.bottom - 4 > o.r.top))
          found.push(`slide ${i + 1}: "${text}" overlaps other text`);
        lines.push({ el, r });
        if (fixed.some(f => r.left < f.right && r.right > f.left && r.top < f.bottom && r.bottom > f.top))
          found.push(`slide ${i + 1}: "${text}" overlaps the logo or Swipe`);
      }
    }
    return found;
  }));

  const count = await page.locator('.slide').count();
  await page.addStyleTag({ content: 'body{display:block!important}.track{overflow:visible!important}' });
  await page.setViewportSize({ width: 420 * Math.max(count, 1), height: 525 });
  for (const f of fs.readdirSync(out)) if (/^slide-\d+\.png$/.test(f)) fs.unlinkSync(path.join(out, f));
  for (let i = 0; i < count; i++)
    await page.screenshot({ path: path.join(out, `slide-${String(i + 1).padStart(2, '0')}.png`), clip: { x: 420 * i, y: 0, width: 420, height: 525 } });
  await browser.close();

  console.log(`${count} slides in ${out}`);
  if (count < 2 || count > 20) problems.push(`Instagram carousels hold 2 to 20 slides, this has ${count}`);
  if (problems.length) { console.error([...new Set(problems)].join('\n')); process.exit(1); }
})().catch(e => { console.error(e.message); process.exit(1); });
