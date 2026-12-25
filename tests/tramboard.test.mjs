// The departure board demo ships compiled code from a private repo: keep it runnable and free of real addresses.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import load from '../public/demos/tramboard/firmware.mjs';

const fw = await load();
let now = 0;
const run = (ms) => { for (const end = now + ms; now < end; now += 16) fw._tb_step(now); };
const text = () => fw.ccall('tb_text', 'string', [], []).split('\n');
const tap = (x, y) => { fw._tb_touch(1, x, y); run(64); fw._tb_touch(0, x, y); run(300); };
fw._tb_begin(0);
run(500);

test('firmware shows made-up stops and departures', () => {
  const [head, ...rows] = text();
  assert.equal(head.split('|')[0], 'Musterplatz');
  assert.equal(rows.length, 3);
});

test('swiping the display changes the stop', () => {
  for (const x of [60, 140, 220]) { fw._tb_touch(1, x, 80); run(16); }
  fw._tb_touch(0, 220, 80); run(500);
  assert.equal(text()[0].split('|')[0], 'Beispielallee');
});

test('the design can be changed in the device menu', () => {
  tap(300, 10); tap(160, 60); tap(260, 60); tap(300, 10);
  assert.equal(fw.ccall('tb_theme', 'string', [], []), 'flap');
});

test('scenes: delay, cancellation, time to go, offline', () => {
  const scene = (n) => { fw._tb_scene(n); run(500); return text(); };
  assert.ok(scene(1).slice(1).some((r) => Number(r.split('|')[3]) >= 2));
  assert.ok(scene(2).slice(1).some((r) => r.endsWith('|1')));
  assert.equal(scene(3)[0].split('|')[2], '1');
  assert.equal(scene(4)[0].split('|')[1], '4');
  assert.equal(scene(0)[0].split('|')[1], '3');
});

test('binary contains no real stop ids, web addresses or home network addresses', () => {
  const bytes = readFileSync('public/demos/tramboard/firmware.wasm', 'latin1');
  assert.doesNotMatch(bytes, /de:0\d{4}|https:\/\/|github_pat|192\.168\.(?!4\.1)/); // 192.168.4.1 = default setup hotspot
});
