# Wordclock demo
`src/demos/wordclock/wordclock.wasm` is the clock's original firmware (https://github.com/jannik-langfeld/wordclock, commit pinned in `build.sh`), compiled for the browser.

- **Original, unchanged logic:** time to words, LED mapping, effects, transitions, ticker, test programs, all games. Colour maths and the current estimate come from FastLED 3.9.4.
- **Replaced (`shim/`, `bridge.cpp`):** Arduino core, LED output, phone connection, storage (records live in memory only).
- **Left out:** Wi-Fi, web server, Alexa, updates, passwords, photos.
- **Changed while building:** personal names and texts are removed; the build stops if one is no longer found.

Rebuild: `pip install ziglang==0.17.1`, then `scripts/demos/wordclock/build.sh <wordclock checkout>` and `npm test`.
