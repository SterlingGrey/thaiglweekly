import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { recognizeHer } from '../../scripts/newsletter-home.mjs';

const plan = JSON.parse(readFileSync(new URL('../../data/recognize-her.json', import.meta.url), 'utf8'));
const entries = plan.weeks.flat();
const catalog = { series: entries.map(([id, pairing, trailer_youtube_id]) => ({
  id, pairing, trailer_youtube_id, title: id, confidence: 'announced'
})) };
const monday = Date.parse('2026-12-21T00:00:00+07:00');
const week = 7 * 86400000;
const links = html => Array.from(html.matchAll(/href="tracker\.html#card-([^"]+)"/g), match => match[1]);

test('three distinct pairings each Bangkok Monday, repeating after 12 weeks', t => {
  t.mock.method(console, 'warn', () => {});
  assert.equal(plan.weeks.length, 12);
  for (const column of [0, 1, 2]) assert.equal(new Set(entries.map(row => row[column])).size, 36);
  for (let i = 0; i <= 12; i++) {
    const expected = plan.weeks[i % 12].map(row => row[0]);
    assert.equal(expected.length, 3);
    for (const time of [monday + i * week, monday + (i + 1) * week - 1]) {
      const html = recognizeHer(catalog, new Date(time).toISOString());
      assert.deepEqual(links(html), expected);
      assert.equal(html.match(/loading="lazy"/g).length, 3);
    }
  }
});

test('changed video, casting and out-of-scope titles are skipped and flagged', t => {
  const warnings = t.mock.method(console, 'warn', () => {});
  const copy = structuredClone(catalog);
  copy.series[0].trailer_youtube_id = 'replacement';
  copy.series[1].pairing = 'New cast';
  copy.series[2].format = 'gl_related';
  copy.series[3].confidence = 'unverified';
  copy.series[4].title = 'A & <B>';
  const html = recognizeHer(copy, monday);
  assert.deepEqual(links(html), entries.slice(4, 7).map(row => row[0]));
  assert.ok(html.includes('A &amp; &lt;B&gt;'));
  assert.ok(warnings.mock.calls[0].arguments[0].includes(entries[0][0]));
  assert.equal(recognizeHer({series: []}, monday), '');
});

test('monthly review appears in the build log at the Bangkok month boundary', t => {
  const warnings = t.mock.method(console, 'warn', () => {});
  const next = new Date(plan.reviewed.slice(0, 7) + '-01T00:00:00Z');
  next.setUTCMonth(next.getUTCMonth() + 1);
  const midnight = next.getTime() - 7 * 3600000;
  recognizeHer(catalog, midnight - 1);
  assert.equal(warnings.mock.callCount(), 0);
  recognizeHer(catalog, midnight);
  assert.match(warnings.mock.calls[0].arguments[0], /Monthly review due/);
});

test('translation wrappers in the heading are not styled as pairing captions', () => {
  // "Her" also matches a show name, so translation can wrap it in .notranslate.
  for (const path of ['index.html', 'scripts/newsletter-home.mjs']) {
    const source = readFileSync(new URL('../../' + path, import.meta.url), 'utf8');
    assert.doesNotMatch(source, /\.recognize\s+\.notranslate\s*\{/);
    assert.match(source, /\.recognize a > \.notranslate\s*\{/);
  }
});
