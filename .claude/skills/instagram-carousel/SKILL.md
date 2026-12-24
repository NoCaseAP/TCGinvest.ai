---
name: instagram-carousel
description: Write, design and export Instagram carousel posts in the tcginvest.ai brand, from a topic to finished 1080x1350 PNG slides and a caption. Use when the user asks for an Instagram carousel, swipe post, multi-slide post, "make a carousel about ...", or wants a topic, list, news story or market update turned into slides. Not for reels, Stories or single-image posts.
---

# Instagram carousel

Based on [jeevanbavandla/instagram-carousel-skill](https://github.com/jeevanbavandla/instagram-carousel-skill) (MIT, commit 243ba08). `upstream/` holds its files unmodified. This file, `build.js` and `brand/` were added for this repository, and **they win wherever the two differ**.

## Brand, already set

Skip the original's brand interview, `brand-config.json`, colours, Poppins font, profile header, progress bar and "Share, Save & Follow" slide.

- Colours: black `#000000`, gold `#FFC021`, dark gold `#C98A00`, white `#FFFFFF`. Price up `#0A7A3A`, price down `#D4141E`, only on white or as a large shape.
- Fonts: Lora SemiBold for headings and big numbers, Inter for everything else. Both are in `brand/`.
- The logo goes on every slide, and "Swipe" with an arrow on every slide but the last. `build.js` adds both. No page counter and no commentary line at the bottom.
- Voice: "we", never a person's name or a founder story. Warm, but a business. Never call cards "cardboard" or play down their worth, and never promise returns.
- The sign-off is "Follow tcginvest.ai for more".
- Games covered: Pokémon, One Piece, Riftbound, Magic: The Gathering. Budgets are in GBP. Show sale prices in the currency they were paid in.

## Steps

1. **Topic.** Check project memory and the earlier posts for the same subject or the same visual idea. Pick another angle if it has been done.
2. **Facts.** Look up every price, date and grading rule now, and put the source and date on the slide or in the caption. Leave out what you cannot confirm. Never fill a gap with a made-up number.
3. **Copy.** Five to ten slides, one point each, readable in three or four seconds. Slide 1 says what the reader gets. The last slide gives them something to keep or use, then the sign-off. The hook formulas in `upstream/workflow.md`, Phase 2, are a starting point. Its "Contrarian" and "I bet you're still" hooks are usually too personal for our voice.
4. **Look.** Use the `antialgorithm` skill for what is left open. Let the picture prove the point of each slide: a card, a border, a price, a corner. `upstream/references/styles.md` has layouts to borrow (checklist, timeline, bar chart), redrawn in our colours. Leave out its grain, glowing orbs, grids and emoji icons.
5. **Build** (below), then open every PNG and look at it.
6. **Deliver** the PNGs in order, with a caption: keywords in the first line, five hashtags at most. Do not post to Instagram.

Card pictures: our own drawn card needs no permission. Publisher and marketplace pictures do, and official ones often carry a SAMPLE mark. Say so when you use one.

## Build

Write `slides.html` with one section per slide. Work in a 420x525 space; export multiplies by 2.5714.

```html
<style>.fact{position:absolute;left:28px;top:80px}</style>
<section class="slide gold"><h1 class="fact">Buying raw?</h1></section>
<section class="slide white footer"><h2 class="fact">1. The front, flat</h2><img src="card.jpg" ...></section>
```

- Backgrounds: `black`, `white`, `gold`. Vary them, and avoid two the same in a row.
- `footer` puts a solid strip behind "Swipe". Use it whenever a picture reaches the bottom left.
- Margins are 28px. The logo ends at 58px, so content starts at about 80px. The strip begins at 463px.
- Ready sizes: `h1` 50px, `h2` 42px, `.num` 72px, body text 15px. A 42px heading holds about 18 characters on a line. Keep text at 11px or more.
- Local pictures are embedded. Mark anything meant to run off the slide with `data-bleed`.

```bash
node .claude/skills/instagram-carousel/build.js slides.html outdir
```

It writes `slide-01.png` and so on, plus `carousel.html`, a swipeable preview in one file. It fails, and says where, when text is cut off, covered, overlapping or too near the edge. It cannot judge contrast or text inside a `data-bleed` picture, so step 5 still matters.

Playwright is already installed in the cloud environment. Elsewhere: `npm i playwright && npx playwright install chromium`. No accounts, keys or paid services are used.
