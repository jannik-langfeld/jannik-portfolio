#!/usr/bin/env bash
# Builds src/demos/wordclock/wordclock.wasm from the ORIGINAL firmware sources of the wordclock repo.
# Usage: scripts/demos/wordclock/build.sh <path to wordclock checkout>
# Needs: git, curl, python3 with `pip install ziglang==0.17.1` (PYTHON=… to pick the interpreter)
set -euo pipefail
SRC=$(cd "${1:?path to the wordclock checkout missing}" && pwd)
COMMIT=ade37eb
HERE=$(cd "$(dirname "$0")" && pwd)
OUT=$(cd "$HERE/../../.." && pwd)/src/demos/wordclock/wordclock.wasm
PYTHON=${PYTHON:-python3}
W=$(mktemp -d); trap 'rm -rf "$W"' EXIT
mkdir -p "$W/src" "$W/lib/fl_real"

# 1. Original sources at a pinned commit. Network, web server, Alexa, OTA and settings storage stay out.
for f in clockface.h clockface.cpp display.h display.cpp games.h games_internal.h games.cpp games_list.cpp \
         games_more.cpp games_more2.cpp intro.h intro.cpp settings.h; do
  git -C "$SRC" show "$COMMIT:src/app/$f" > "$W/src/$f"
done
git -C "$SRC" show "$COMMIT:include/hardware.h" > "$W/src/hardware.h"

# 2. Remove personal names and the system settings (host names, default password). Fails if the source changed.
"$PYTHON" - "$W/src" <<'PY'
import pathlib, re, sys
d = pathlib.Path(sys.argv[1])
removed = []
def sub(name, pattern, repl):
    """Replaces the single match; group 'old' is remembered and must not show up in the result."""
    p = d / name
    t = p.read_text()
    found = list(re.finditer(pattern, t, flags=re.S))
    assert len(found) == 1, f"{name}: {pattern!r} matched {len(found)}x"
    if 'old' in found[0].groupdict(): removed.append(found[0]['old'])
    p.write_text(re.sub(pattern, repl, t, flags=re.S))
sub('settings.h', r'  // --- System -+\n.*?(?=  void load\(\);)', '')
sub('settings.h', r'(String name = )"(?P<old>[^"]*)"', r'\1"Wordclock"')
sub('settings.h', r'(String scrollText = )"(?P<old>[^"]*)"', r'\1"HALLO <3"')
sub('settings.h', r'(String introText = )"(?P<old>[^"]*)"', r'\1"HALLO"')
sub('settings.h', r'bool introOn = true;', 'bool introOn = false;')
sub('games_more.cpp', r'(WORDS\[\] = \{\s*)"(?P<old>[^"]*)",\s*', r'\1')  # first word is a name
sub('games.cpp', r'(slots\[1\]\.name = )"(?P<old>[^"]*)"', r'\1"Bot"')
(d / 'removed.txt').write_text('\n'.join(removed))
PY

# 3. Libraries in the versions the firmware uses
curl -fsSL https://codeload.github.com/FastLED/FastLED/tar.gz/refs/tags/3.9.4 | tar xz -C "$W/lib/fl_real" --strip-components=2 FastLED-3.9.4/src
curl -fsSL -o "$W/lib/ArduinoJson.h" https://github.com/bblanchon/ArduinoJson/releases/download/v7.2.1/ArduinoJson-v7.2.1.h

# 4. Compile
FL="$W/lib/fl_real"
"$PYTHON" -m ziglang c++ -target wasm32-wasi -mexec-model=reactor -std=gnu++17 -Os -flto -s -fno-exceptions -fno-rtti -w \
  -DNDEBUG -DFASTLED_STUB_IMPL -DFASTLED_FORCE_SOFTWARE_SPI -DARDUINOJSON_ENABLE_ARDUINO_STRING=1 \
  -I"$W/src" -I"$HERE/shim" -I"$W/lib" -I"$FL" \
  "$HERE/bridge.cpp" "$W"/src/*.cpp "$FL"/{lib8tion,hsv2rgb,colorutils,power_mgt,crgb}.cpp \
  -Wl,--strip-all -o "$W/out.wasm"

# 5. None of the removed texts may survive in the result
"$PYTHON" - "$W/src/removed.txt" "$W/out.wasm" <<'PY'
import pathlib, sys
data = pathlib.Path(sys.argv[2]).read_bytes().lower()
for text in pathlib.Path(sys.argv[1]).read_text().splitlines():
    assert text.lower().encode() not in data, 'a removed personal text is still in the compiled file'
PY
cp "$W/out.wasm" "$OUT"
ls -l "$OUT"
