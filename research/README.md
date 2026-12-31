# TCG market research

Checked facts about the trading card market, for the website and its chatbot. The research agent (`.claude/agents/tcg-researcher.md`) refreshes them every week and opens a pull request, so nothing here changes until it is merged.

| File | What it is |
|---|---|
| `facts.json` | Every fact, with its sources, dates and how sure we are |
| `chatbot.txt` | The same facts as plain text for the chatbot's instructions. Made by `check.py`, so do not edit it |
| `check.py` | Rejects a fact with no source, a bad date or a source we may not use |
| `breadth.py` | Counts how many dearer cards are rising or falling in each game, from Cardmarket's free price files |

This repository is public. Do not put card prices or `breadth.py` results in it: we have found no terms that clearly let us republish Cardmarket's data. The results go in the private weekly report.

## A fact

- `text`: one or two sentences, ready to show.
- `asOf`: the date the figure was true. `checked`: the day we read the source. `recheckBy`: after this day the chatbot stops using it.
- `confidence`: `confirmed` means the organisation's own page or filing was read. `reported` means someone else reported it. `disputed` means sources disagree, and `note` says how.
- `use`: `website`, `chatbot` or both. Facts for the chatbot alone still need checking by hand before they go on a page.
- `note`: limits, or a credit that must be shown.

On the website, show the date and a link to the source beside each fact, and hide any fact past its `recheckBy`.

## Run the checks

```
python3 research/check.py
```
