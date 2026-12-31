#!/usr/bin/env python3
"""How many dearer cards are rising or falling, by game.

Reads Cardmarket's free daily price files and compares each single's 7-day average
sale price with its 30-day average. Prints totals only, never a card's price.
Usage: python3 -I research/breadth.py [folder for downloads]
"""
import json, os, statistics, sys, tempfile, urllib.request

BASE = "https://downloads.s3.cardmarket.com/productCatalog/"
GAMES = {"pokemon": 6, "one-piece": 18, "riftbound": 22, "magic": 1}
FLOOR = 20  # euros, 30-day average


def load(folder, path):
    name = os.path.join(folder, path.rsplit("/", 1)[-1])
    if not os.path.exists(name):  # one download per file per run
        urllib.request.urlretrieve(BASE + path, name)
    with open(name) as f:
        return json.load(f)


def measure(guide, singles):
    """Leaves out versions whose two averages are equal: too few sales to tell."""
    ids = {p["idProduct"] for p in singles["products"]}
    changes = []
    for p in guide["priceGuides"]:
        if p["idProduct"] not in ids:
            continue
        for version in ("", "-foil"):
            week, month = p.get("avg7" + version), p.get("avg30" + version)
            if week and month and month >= FLOOR and week != month:
                changes.append(week / month - 1)
    if not changes:
        return None
    share = lambda test: round(100 * sum(map(test, changes)) / len(changes))
    return {
        "date": guide["createdAt"][:10],
        "cards": len(changes),
        "medianChangePct": round(100 * statistics.median(changes), 1),
        "risingPct": share(lambda c: c > 0),
        "up10Pct": share(lambda c: c > 0.10),
        "down10Pct": share(lambda c: c < -0.10),
    }


def main():
    folder = sys.argv[1] if len(sys.argv) > 1 else tempfile.mkdtemp()
    os.makedirs(folder, exist_ok=True)
    print(json.dumps({game: measure(load(folder, f"priceGuide/price_guide_{n}.json"),
                                    load(folder, f"productList/products_singles_{n}.json"))
                      for game, n in GAMES.items()}, indent=1))


if __name__ == "__main__":
    main()
