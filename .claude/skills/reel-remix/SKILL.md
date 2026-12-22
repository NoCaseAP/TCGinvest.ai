---
name: reel-remix
description: Make a new vertical reel in our brand from the format of viral Instagram, TikTok or YouTube Shorts videos - rank the references, break down hook, cuts and pacing, rebrand, storyboard, then build and render the video. Use when the user shares reels they like or asks to remix a reel or viral format, copy a reel's style, break down why a reel works, or says "format remix", "format-remix" or "reel remix".
---

# Reel Remix

Five steps by [petersindex/reel-remix](https://github.com/petersindex/reel-remix) (MIT, commit 867558e, v0.2.0). Everything in `skills/` and `reference/` is unmodified. This file and `speech_here.py` were added for this repository.

Read each step's file when you reach it, and run only the steps asked for:

1. `skills/high-roller/SKILL.md`: rank the reference reels by engagement
2. `skills/detective/SKILL.md`: break down the format, shot by shot
3. `skills/brand-cop/SKILL.md`: brand sheet, and what replaces their look
4. `skills/director/SKILL.md`: script and storyboard, then stop for the user's go
5. `skills/editor/SKILL.md`: key frames, stop for the user's go, then animate and render

`reference/not-a-copy.md` applies to all of them: take structure and pacing, never the footage, audio, words, face, characters or logo. Keep downloaded references and their transcripts out of git; this repository is public. Work in a folder outside the repository.

## In this cloud environment

Tested 22 Dec 2026 with hyperframes 0.10.61. Set `HYPERFRAMES_NO_TELEMETRY=1` before every `npx hyperframes` command, otherwise usage statistics are sent.

- **Getting the reels.** Instagram and YouTube are blocked, so `yt-dlp` cannot fetch links. Ask the user to attach the video itself (a saved file or a screen recording); use it as `refs/<name>.mp4`. Crop a screen recording to the reel before measuring. Never ask for Instagram passwords or cookies.
- **Ranking.** Likes, comments and post date come from a screenshot or the user. With one reference, skip this step.
- **Speech.** `hyperframes transcribe` and `tts` need huggingface.co, which is blocked. Use `speech_here.py` instead (English only; run it with no arguments for usage), then `npx hyperframes transcribe <out.json> --dir <folder> --json` to import the words. Its output has the same word times.
- **Building.** The Editor needs HyperFrames' own skill: `npx hyperframes skills update hyperframes`, then read `~/.agents/skills/hyperframes/SKILL.md` or `~/.claude/skills/hyperframes/SKILL.md`.
- **Preview.** The local preview server cannot be opened by the user. Attach the contact sheet or a draft render instead.
- Do not use the HyperFrames options that go through HeyGen (`--engine heygen`, `cloud`, `share`, `publish`): they upload the work, and some are paid.

## TCGInvest.ai rules, which win over the skill

- Black, gold and white. Voice is "we"; no founder name, face or first-person story.
- Never play down what cards are worth, and never promise returns. Every price or claim on screen needs a real source and date.
- Avoid engagement bait: use "comment KEYWORD" only if the user wants it and something is really sent in reply.
- Music must be owned or licensed; not the reference's audio.
