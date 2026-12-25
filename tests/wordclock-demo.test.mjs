// The wordclock demo runs the original firmware as WebAssembly; these tests drive it without a browser.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadWordclock } from '../src/demos/wordclock/engine.ts';

const wasm = readFileSync('src/demos/wordclock/wordclock.wasm');
async function boot(minute = 0) {
  const h = { now: 1000, minute, state: null };
  h.clock = await loadWordclock(wasm, {
    millis: () => h.now, daySeconds: () => h.minute * 60, random: () => 0.42, onState: (s) => { h.state = s; },
  });
  h.run = (ms) => { for (const end = h.now + ms; h.now < end;) { h.now += 20; h.clock.step(); } };
  return h;
}
const lit = (clock) => {
  const f = clock.frame();
  const on = (i) => f[i * 3] + f[i * 3 + 1] + f[i * 3 + 2] > 0;
  return clock.leds.map(([a, b], i) => (on(a) && on(b) ? clock.letters.flat()[i] : '')).join('');
};

test('firmware says the time in German', async () => {
  const { clock } = await boot();
  const at = (h, m) => clock.words(h * 60 + m).join(' ');
  assert.equal(at(13, 0), 'ES IST EIN UHR');
  assert.equal(at(3, 20), 'ES IST ZWANZIG NACH DREI');
  assert.equal(at(15, 25), 'ES IST FÜNF VOR HALB VIER');
  assert.equal(at(23, 59), 'ES IST FÜNF VOR ZWÖLF');
  clock.set('quarter', 1);
  assert.equal(at(3, 15), 'ES IST VIERTEL VIER');
});

test('rendered LEDs match the words for every minute, plus the minute dots', async () => {
  const h = await boot();
  h.clock.set('transition', 0);
  for (h.minute = 0; h.minute < 1440; h.minute++) {
    h.run(700);
    // The firmware lists the words in spoken order, the face shows them in reading order
    const sorted = (s) => [...s].sort().join('');
    assert.equal(sorted(lit(h.clock)), sorted(h.clock.words(h.minute).join('')), `minute ${h.minute}`);
    const f = h.clock.frame();
    assert.equal(h.clock.dots.filter((i) => f[i * 3] > 0).length, h.minute % 5);
  }
});

test('LED strip is wired as a serpentine of 224 LEDs', async () => {
  const { clock } = await boot();
  assert.equal(clock.ledCount, 224);
  assert.deepEqual(clock.leds[0], [0, 1]);
  assert.deepEqual(clock.leds[11], [43, 42]);
  assert.equal(new Set([...clock.leds.flat(), ...clock.dots]).size, 224);
});

test('a snake game runs from countdown to game over', async () => {
  const h = await boot();
  h.clock.startGame('snake', '1p');
  h.run(500);
  assert.equal(h.state.ph, 'count');
  h.run(3000);
  assert.equal(h.state.ph, 'play');
  h.run(12000); // nobody steers: the snake hits the wall
  assert.equal(h.state.ph, 'over');
  h.clock.stopGame();
  h.run(200);
  assert.equal(h.state.ph, 'idle');
});

test('every offered game starts', async () => {
  const src = readFileSync('src/demos/wordclock/games.ts', 'utf8');
  const games = [...src.matchAll(/key: '(\w+)', mode: '(\w+)'/g)];
  assert.ok(games.length >= 8);
  for (const [, key, mode] of games) {
    const h = await boot();
    h.clock.startGame(key, mode);
    h.run(3400);
    assert.equal(h.state.g, key);
    assert.equal(h.state.ph, 'play', key);
  }
});

// Personal texts are checked in scripts/demos/wordclock/build.sh, which knows them from the source.
test('no credentials, addresses or network code are compiled in', () => {
  assert.doesNotMatch(wasm.toString('latin1'), /ssid|password|passwort|\d+\.\d+\.\d+\.\d+|https?:|\.local/i);
});
