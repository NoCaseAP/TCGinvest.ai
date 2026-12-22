# Running these skills in this repository

Copied from https://github.com/fahniazz/shorts-studio-skills (formerly claude-shorts-skills), commit 63b9d9f, MIT.
Local changes: `~/.claude/skills/` paths in the docs now read `.claude/skills/`, licence copies were added, and this
file was added with a pointer to it in two SKILL.md files.

Tested on 2026-12-22 in a cloud session (Linux, no GPU): still frames from the bridge and palace templates, a
6-frame draft clip, and `captions.py`. The full pipeline, voice and final export were not tested.

## Render project
Build it outside `.claude/`. Copy a template to `src/videos/<name>/` and `templates/scripts/` to `scripts/`, and use
`templates/tsconfig.json`. Versions that worked: react and react-dom 19.3.1, remotion, @remotion/bundler, /cli,
/renderer and /three 4.0.540, three 0.170.0, @react-three/fiber 9.8.2, @react-three/postprocessing 3.0.4,
postprocessing 6.36.6, with an npm override of n8ao to 1.10.3.

    export REMOTION_GL=swangle
    export CHROME_PATH=$(find /opt/pw-browsers -type f -name chrome-headless-shell | head -1)

Rendering has no GPU here and is slow: 45 frames at 540x960 did not finish in 150 seconds. Render stills first and
long clips in short ranges.

## Not included
- `npm run director` (the cartoon director plan) is not in the public source. Write the shot plan by hand.
- `scripts/gold/gold_check.py` is at `.claude/skills/minecraft-shorts/scripts/gold_check.py`.
- Kenney 3D models (CC0). Templates render without them, with fewer trees and props. The court and diorama templates
  also need an HDRI and a sky image.
- The Minecraft render engine (`engines/minecraft` in the source repository), which `minecraft-story` needs. It also
  needs textures from the user's own copy of Minecraft Java. Never commit those textures.

## Outside services, all optional
- ElevenLabs voice (`eleven_voice.py`) sends the script text to ElevenLabs and uses paid credits. Get the user's
  yes first. Never put the key in this repository: it is public.
- faster-whisper word timing downloads a model from Hugging Face on first use.
- Some docs suggest Google Gemini for fact checks and vidIQ for statistics. Use web search instead unless the user asks.

This project's brand rules win over the skills' house style and the original author's "user rules".
