#!/usr/bin/env python3
"""Checks research/facts.json, then writes the chatbot's copy, research/chatbot.txt.

Usage: python3 research/check.py [YYYY-MM-DD]   (the date to check against, default today)
Fails if a fact is badly formed. Facts past their recheck date are left out of chatbot.txt.
"""
import datetime, json, pathlib, sys

HERE = pathlib.Path(__file__).parent
TOPICS = {"releases", "grading", "supply", "demand", "prices", "records", "costs", "tax"}
GAMES = {"pokemon", "one-piece", "riftbound", "magic"}
KINDS = {"official", "report", "tracker"}
# Their terms bar automated reading or reuse, so nothing may rest on them.
BLOCKED = ("tcgindex.io", "sparkl.gg", "komptcg.com", "cardwire", "tcgcsv.com")


def problems(fact):
    out = []
    try:
        as_of, checked, recheck = (datetime.date.fromisoformat(fact[k]) for k in ("asOf", "checked", "recheckBy"))
        if as_of > checked:
            out.append("asOf is after checked")
        if recheck <= checked:
            out.append("recheckBy must be after checked")
    except (KeyError, TypeError, ValueError):
        out.append("asOf, checked and recheckBy must be YYYY-MM-DD dates")
    if not fact.get("text") or len(fact["text"]) > 300:
        out.append("text must be 1 to 300 characters")
    if fact.get("topic") not in TOPICS:
        out.append("unknown topic")
    if not fact.get("games") or set(fact["games"]) - GAMES:
        out.append("unknown game")
    if not isinstance(fact.get("use"), list) or set(fact["use"]) - {"website", "chatbot"}:
        out.append("use must list website, chatbot, both or neither")
    sources = fact.get("sources") or []
    if not sources:
        out.append("no source")
    for s in sources:
        if not str(s.get("url", "")).startswith("https://") or not s.get("name") or s.get("kind") not in KINDS:
            out.append("each source needs a name, an https url and a kind")
        if any(b in str(s.get("url", "")).lower() for b in BLOCKED):
            out.append("blocked source: " + s["url"])
    level = fact.get("confidence")
    if level not in {"confirmed", "reported", "disputed"}:
        out.append("unknown confidence")
    if level == "disputed" and not fact.get("note"):
        out.append("a disputed fact needs a note")
    return out


def main():
    today = datetime.date.fromisoformat(sys.argv[1]) if len(sys.argv) > 1 else datetime.date.today()
    facts = json.loads((HERE / "facts.json").read_text())["facts"]
    bad, seen = [], set()
    for fact in facts:
        name = fact.get("id", "(no id)")
        bad += [f"{name}: {p}" for p in problems(fact)]
        if name in seen:
            bad.append(f"{name}: id used twice")
        seen.add(name)
    if bad:
        sys.exit("\n".join(bad))
    late = [f["id"] for f in facts if datetime.date.fromisoformat(f["recheckBy"]) < today]
    live = [f for f in facts if "chatbot" in f["use"] and f["id"] not in late]
    lines = ["Checked facts. Give the date with any figure, name the source, and never go beyond what is written here."]
    for f in live:
        flag = "" if f["confidence"] == "confirmed" else f" [{f['confidence']}]"
        note = " Note: " + f["note"] if f.get("note") else ""
        lines.append(f"- {f['text']}{note} (as of {f['asOf']}; source: {f['sources'][0]['name']}){flag}")
    (HERE / "chatbot.txt").write_text("\n".join(lines) + "\n")
    print(f"{len(facts)} facts passed. {len(live)} in chatbot.txt.")
    held = [f["id"] for f in facts if not f["use"]]
    if held:
        print("Held back until checked by hand: " + ", ".join(held))
    if late:
        print("Past their recheck date, left out: " + ", ".join(late))


if __name__ == "__main__":
    main()
