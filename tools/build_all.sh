#!/bin/bash
# POORA PIPELINE — ek command. CI jo render karega wahi file banati hai.
set -e
cd "$(dirname "$0")/.."
SRC=${1:-stories/kamra-timeline-real.json}
TMP=$(mktemp -d)

python3 tools/make_shots_from_lines.py "$SRC" stories/kamra-nau.json "$TMP/shots.json"
python3 tools/set_worlds_auto.py "$TMP/shots.json" "$TMP/world.json"
python3 tools/breakdown_shots.py "$TMP/world.json" "$TMP/final.json"
python3 tools/attach_visemes.py "$TMP/final.json" stories/kamra-visemes.json "$TMP/render.json"
python3 tools/cinematic_timeline.py "$TMP/render.json" stories/kamra-cine-real.json

# INVARIANTS — render se PEHLE. Research: constraints final document par, raw par nahi.
python3 tools/invariants.py stories/kamra-cine-real.json || {
  echo "❌ invariants fail — render mat karo"; exit 1; }
echo "-> stories/kamra-cine-real.json (CI isi ko render karta hai)"
