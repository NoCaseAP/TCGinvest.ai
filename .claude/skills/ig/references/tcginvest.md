# tcginvest.ai rules for the ig skills

These skills are [nicojunk/claude-ig](https://github.com/nicojunk/claude-ig) (MIT, commit 5e9b2d9), written for a German fitness creator. This file was written for this repository and wins wherever the two differ.

## Voice and content

- Write in British English. Treat the German lines as examples of structure, never as copy to use. Ignore "du/Sie" rules.
- We are a business: say "we". No founder name, photo, personal story or first-person anecdote. Where a rubric scores "creator voice" or "personal experience", score how well the copy fits this voice instead.
- Niche: trading cards as an investment (Pokémon, One Piece, Riftbound, Magic: The Gathering). Replace every fitness topic, hashtag and audience with this one.
- Make cards feel valuable. Never call them "cardboard" or play down their worth. Never promise or imply returns.
- Every price, sale, date and percentage needs a source checked that day. Never fill a template with an invented number, client result or testimonial.
- Sign-off: "Follow tcginvest.ai for more". Prices in GBP unless the sale was in another currency.
- At most five hashtags, specific to the card, set or game. Put search words in the caption's first line.
- Do not pad to reach 500 characters. A short caption that works beats a long one.
- Look: black, gold #FFC021 and white. Use `antialgorithm` for creative choices and `reel-remix` to build a reel.

## Claims to treat with care

- The algorithm weights ("DM sends count 3 to 5 times a like"), benchmarks and best posting times are the author's rules of thumb with no source given. Do not quote them as fact; check Instagram's own guidance when a decision rests on one.
- The 100-point score is a checklist, not a forecast. Give it in one line unless the full table is asked for.
- Paid, gifted or affiliate posts: the account is UK-facing, so lead with "Ad" or "#ad" and check current ASA guidance, not the German "Werbung" rule. There are no partners yet.

## Data and safety

- This repository is public. Never commit tokens, account metrics or a filled-in `account-baseline.md`; leave that file as a blank template.
- Never put a token in a command or a reply. The scripts read `INSTAGRAM_ACCESS_TOKEN`, `INSTAGRAM_USER_ID`, `META_PAGE_TOKEN`, `META_PAGE_ID` and `APIFY_TOKEN` from the environment.
- No Instagram account is connected here, and the `mcp__claude_ai_Instagram_MCP__*` tools the text mentions are not available. For `analyze`, `audit` and `strategy`, ask for screenshots or exported figures from Instagram Insights, and say what is missing. Never estimate metrics.
- `ig-research`, `video-analyzer` and `content-strategie` are separate skills that are not installed. Use web search and what the user supplies.
- Never post, reply, delete comments or set up Make.com or ManyChat automation without the user's go-ahead.
- `scripts/score_content.py` and `scripts/analyze_post.py` are unmodified and had only been partly read, not run, when added on 24 Dec 2026. The scorer looks for some German phrases, so score English drafts by reading the rubric.

## What was changed from the original

Descriptions rewritten and this file linked from each skill and agent; `allowed-tools` pre-approvals removed from the skills; file paths fixed for this repository; the author's partner list, database address and `~/Desktop/.env` steps removed. The installer, tests and docs were left out.
