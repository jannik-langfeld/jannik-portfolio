// Runs after `astro build`. Guards the basics every agent must not break.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';

import { COLS, MAX_COMMANDS, ROWS, levels, step } from '../src/lib/robot.ts';
import { cellsAt } from '../src/lib/wordclock.ts';

const langs = ['de', 'en'];
const projects = readdirSync('content/projects', { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
const page = (p) => readFileSync(`dist${p}index.html`, 'utf8');

test('every project has a page in every language', () => {
  for (const lang of langs) for (const slug of projects) assert.ok(existsSync(`dist/${lang}/projects/${slug}/index.html`), `${lang}/${slug}`);
});

test('pages declare their language and hreflang alternates', () => {
  for (const lang of langs) {
    const html = page(`/${lang}/`);
    assert.match(html, new RegExp(`<html lang="${lang}"`));
    for (const alt of langs) assert.match(html, new RegExp(`hreflang="${alt}"`));
  }
});

test('about page exists in every language', () => {
  for (const lang of langs) assert.ok(existsSync(`dist/${lang}/about/index.html`), lang);
});

test('home links to every project', () => {
  const html = page('/de/');
  for (const slug of projects) assert.ok(html.includes(`/de/projects/${slug}/`), slug);
});

test('AGENTS.md stays compact (< 500 tokens ≈ 2000 chars)', () => {
  assert.ok(readFileSync('AGENTS.md', 'utf8').length < 2000);
});

test('every page with example data says so', () => {
  for (const lang of langs) for (const slug of projects) {
    const yaml = readFileSync(`content/projects/${slug}/project.yaml`, 'utf8');
    if (!/example: true|source: example/.test(yaml)) continue;
    const html = page(`/${lang}/projects/${slug}/`);
    const marked = (yaml.match(/example: true|source: example/g) ?? []).length;
    const tags = (html.match(/class="example-tag/g) ?? []).length;
    assert.ok(tags >= marked + 1, `${lang}/${slug}: ${tags} labels for ${marked} example entries plus notice`);
  }
});

test('every robot level can be solved within the command limit', () => {
  for (const [i, level] of levels.entries()) {
    let poses = [level.start];
    const seen = new Set();
    let solvedIn = -1;
    for (let n = 1; n <= MAX_COMMANDS && solvedIn < 0; n++) {
      const next = [];
      for (const p of poses) for (const c of ['F', 'L', 'R']) {
        const q = step(level, p, c);
        if (!q) continue;
        assert.ok(q.x >= 0 && q.x < COLS && q.y >= 0 && q.y < ROWS);
        const key = `${q.x},${q.y},${((q.dir % 4) + 4) % 4}`;
        if (seen.has(key)) continue;
        seen.add(key);
        next.push(q);
        if (q.x === level.goal[0] && q.y === level.goal[1]) solvedIn = n;
      }
      poses = next;
    }
    assert.ok(solvedIn > 0, `level ${i + 1}`);
  }
});

test('the word clock can show every minute of the day', () => {
  for (const lang of langs) for (let m = 0; m < 1440; m++) {
    const cells = cellsAt(lang, m);
    assert.equal(new Set(cells).size, cells.length, `${lang} ${m}: words overlap`);
  }
});
