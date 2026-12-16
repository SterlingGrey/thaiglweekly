import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { withBookGiveaway } from '../../scripts/book-giveaway.mjs';

const close = Date.parse('2026-12-21T05:00:00Z');
for (const file of ['index.html', 'terms-of-surrender.html']) {
  test(file + ' shows one giveaway through Sunday 11:59 PM Eastern and removes it on expiry', () => {
    const html = readFileSync(new URL('../../' + file, import.meta.url), 'utf8');
    const clean = withBookGiveaway(html, close);
    const active = withBookGiveaway(clean, close - 1);
    assert.equal(withBookGiveaway(active, close - 1), active);
    assert.equal(withBookGiveaway(active, close), clean);
    assert.equal(withBookGiveaway(clean, close + 1), clean);
    assert.doesNotMatch(clean, /VWBAk|id="book-giveaway"/);
    assert.match(active, /<main[^>]*>\s*<!-- BOOK GIVEAWAY -->/);
    assert.equal(active.match(/href="https:\/\/gleam\.io\/VWBAk\/terms-of-surrender-release-giveaway"/g)?.length, 1);
    const text = active.match(/<aside id="book-giveaway"[^>]*>([\s\S]*?)<\/aside>/)[1].replace(/<[^>]+>/g,'').trim();
    assert.equal(text,'Win signed paperbacks (US) or both ebooks (worldwide). Our free giveaway closes Sunday, December 20. 18+. Enter here.');
  });
}
