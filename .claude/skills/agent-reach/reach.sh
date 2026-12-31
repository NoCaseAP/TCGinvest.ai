#!/usr/bin/env bash
# Runs a pinned Agent-Reach with only its no-login, no-browser parts.
# Usage: reach.sh <channel> <action> [args]
set -euo pipefail

COMMIT=6b0b283ef90c6078ba1e49d84bfd8b1b24b05722   # v1.6.3, 28 Dec 2026
ROOT="${REACH_ROOT:-${TMPDIR:-/tmp}/agent-reach-$COMMIT}"

extra=()
case "${1:-} ${2:-}" in
  "youtube search"|"youtube read"|"youtube subtitle"|"github search"|"github read"|"web search"|"web read") ;;
  # Without this flag, Agent-Reach downloads a 700 MB browser and asks for a login.
  "reddit search"|"reddit read"|"twitter search") extra=(--backend public-web) ;;
  *) echo "Not enabled here: '${1:-} ${2:-}'. See SKILL.md for what is." >&2; exit 2 ;;
esac
for arg in "$@"; do
  case "$arg" in --b*) echo "--backend is fixed by this script." >&2; exit 2 ;; esac
done

if [ ! -x "$ROOT/venv/bin/agent-reach" ]; then
  mkdir -p "$ROOT/home"
  python3 -m venv "$ROOT/venv"
  "$ROOT/venv/bin/pip" install -q --disable-pip-version-check \
    "https://codeload.github.com/Panniantong/Agent-Reach/zip/$COMMIT" >&2
fi

# Its own home folder, so it never sees or changes the real one.
export HOME="$ROOT/home" AGENT_REACH_NO_CLOUD_HINT=1
cd "$HOME"
exec "$ROOT/venv/bin/agent-reach" "$@" ${extra[@]+"${extra[@]}"}
