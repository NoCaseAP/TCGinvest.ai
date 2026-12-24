# Sealed hub data feeds

The hub (`#sealed` on the website) reads one file, `sealed/data/market.json`. That file is not in this repository: it holds TCGplayer and Cardmarket prices, and the repository is public. `node feeds/run.mjs` builds that file. It needs Node 20 or newer and no packages.

## Turn on the daily update

Settle the right to show the prices first (see "Before launch"). While this repository is public, so is everything the update saves.

1. On GitHub open **Settings > Secrets and variables > Actions > Variables** and add `SEALED_FEED` with the value `on`.
2. Open **Actions > Sealed price feed > Run workflow** to run it once straight away.

Each run saves to a branch called `market-data`. The live site picks the newer file up by itself, so the website does not need to be published again. History grows by one day each time. It also saves what the rule said that day and the figures it saw, in `calls/`, and never writes over an earlier day, so the calls can be judged later.

## The sources

| Source | Brings | Needs |
|---|---|---|
| TCGCSV | TCGplayer market price and lowest listing (US dollars) | Nothing |
| Cardmarket price guide | Cardmarket trend, lowest listing, 7 and 30-day averages (euros) | Nothing |
| TCGGraph | Both of the above from one key, with daily history from 26 October 2025. Replaces the two free feeds when it is on | Secret `TCGGRAPH_KEY`, from $29 a month |
| eBay Browse | Copies listed in the UK and the lowest price | Secrets `EBAY_ID` and `EBAY_SECRET`, free from developer.ebay.com |
| CSV | Anything else, such as sales or Japan prices | A file in `feeds/csv/` |

Add secrets under **Settings > Secrets and variables > Actions > Secrets**. Never put a key in a file here, because this repository is public.

The TCGGraph and eBay feeds were written from their documentation and tested with made-up replies. They have not run against the real services yet.

## Before launch

- Cardmarket and TCGplayer are both closed to new API applications (their help pages, read 24 December 2026).
- TCGplayer's API terms bar competing services and mixing its prices with other sources without written approval. TCGCSV is a copy of that data, so do not put it on a public or paid page before that is settled.
- We found no terms that clearly allow a paid product to show Cardmarket's price file either. TCGGraph's terms do allow it.
- TCGGraph does not allow its raw data to be passed on as a data set. Make this repository private, or serve the file another way, before you use that key.

## Add a product

Add a line to `feeds/catalogue.json`. `ids.tcgplayer` is the number in the TCGplayer address. `tcgCategory` and `tcgGroup` are TCGCSV's numbers for the game and the set. `ids.cardmarket` is `idProduct` in Cardmarket's product list. Leave out any you do not have.

## CSV files

First line: `date,product,market,price,low,listings,sold`. `product` is the id in the catalogue, `market` is `tcgplayer`, `cardmarket`, `ebayuk` or `japan`, and the price is in that market's own currency. Leave a cell empty when there is no figure.

## Rules and costs

The buy, sell, hold and ignore rule is in `sealed/rule.js`. It was tested once on 2026 prices and is not proven, so the page calls it a trial. Those prices have now been seen, so a changed threshold needs new data to test it. Fees, duty, tax and shipping are in `COSTS` in `sealed/engine.js`. Run the checks with `node --test feeds/test/*.test.mjs`.

Past prices: `python3 feeds/backfill.py` reads TCGCSV's archive once and keeps each file, because repeat downloads can get you blocked.
