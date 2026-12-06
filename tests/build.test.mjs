// Runs after `astro build`. Guards the basics every agent must not break.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';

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
