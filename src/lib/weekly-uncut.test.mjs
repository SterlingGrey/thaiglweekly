import assert from 'node:assert/strict';
import test from 'node:test';
import { weeklyLinkInfo } from '../../scripts/tracker-extras-data.mjs';

const show = { confidence: 'confirmed', trailer_youtube_id: 'promo', trailer_kind: 'teaser', pilot_youtube_id: 'pilot' };
const route = { name: 'Example', url: 'https://example.org/en/videos/show', uncut: true };

test('Uncut is opt-in per viewing link, independent of the preferred platform', () => {
  assert.equal(weeklyLinkInfo(show, route).uncut, true);
  for (const uncut of [false, undefined, 'true']) {
    assert.equal(weeklyLinkInfo(show, { ...route, preferred: true, uncut }).uncut, false);
  }
  assert.equal(weeklyLinkInfo({ confidence: 'reported' }, route).uncut, false);
});

test('Missing, insecure and generic platform URLs cannot qualify', () => {
  for (const url of [undefined, '/series', 'http://example.org/show', 'https://example.org/',
    'https://example.org/en_us/?lang=en', 'https://example.org/home', 'https://www.youtube.com/@studio']) {
    assert.equal(weeklyLinkInfo(show, { ...route, url }).uncut, false, String(url));
  }
});

test('Identify promotional videos even if a route is marked uncut', () => {
  for (const [url, kind] of [
    ['https://www.youtube.com/watch?v=promo&t=1', 'teaser'],
    ['https://youtu.be/promo', 'teaser'],
    ['https://www.youtube.com/embed/pilot', 'pilot'],
  ]) {
    const result = weeklyLinkInfo(show, { ...route, url });
    assert.equal(result.detail, kind);
    assert.equal(result.uncut, false);
  }
  assert.equal(weeklyLinkInfo(show, { ...route, link_label: 'Official trailer' }).uncut, false);
});

test('Keep a genuine YouTube episode and its part label', () => {
  const episode = { ...route, url: 'https://www.youtube.com/watch?v=episode', link_label: 'Ep. 1 · Part 1' };
  assert.deepEqual(weeklyLinkInfo(show, episode), { isHome: false, detail: episode.link_label, uncut: true });
});
