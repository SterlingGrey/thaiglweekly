import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL('../../' + path, import.meta.url), 'utf8');
const guide = read('js/tracker-guide.js');
const build = read('scripts/build-site.mjs');

test('guide assets survive rebuilds and the two published Tracker entry points match the workspace', () => {
  for (const asset of ['js/tracker-guide.js', 'css/tracker-guide.css']) {
    assert.ok(read(asset).length);
    assert.ok(build.includes('join(outDir, "' + asset + '")'), asset);
  }
  for (const path of ['src/tracker-workspace.html', 'tracker.html', 'tracker2.html']) {
    const html = read(path);
    assert.equal(html.match(/id="tracker-guide-open"/g)?.length, 1, path);
    assert.match(html, /id="tracker-guide-open" hidden aria-haspopup="dialog"/);
    assert.match(html, /<script defer src="js\/tracker-guide\.js/);
    assert.match(html, /<link rel="stylesheet" href="css\/tracker-guide\.css/);
    for (const id of ['global-search', 'my-tracker-panel', 'streaming-platforms-list',
      'uncut-only', 'toggle-tz-btn', 'enable-translation']) {
      assert.ok(html.includes('id="' + id + '"'), path + ' missing ' + id);
    }
    assert.match(html, /data-guide-save[^>]*>Save to My Tracker/);
    assert.match(html, /data-guide-progress[^>]*>[^<]*\+<\/button>/);
  }
  assert.match(read('js/tracker-extras.js'), /dataset\.followPair/);
});

test('guide is opt-in and only directs readers to existing tools', () => {
  assert.match(guide, /location\.hash === '#guide'/);
  assert.match(guide, /dialog\.showModal\(\)/);
  assert.match(guide, /href="\/join\/"/);
  assert.equal((guide.match(/id: '[a-z]+', title:/g) || []).length, 6);
  const actions = [...guide.matchAll(/\['(\w+)', '/g)].map(m => m[1]);
  assert.ok(actions.includes('save') && actions.includes('pairs'));
  for (const key of actions) {
    if (key !== 'premium') assert.ok(guide.includes("case '" + key + "':"), key);
  }
  // A demonstration must never update the reader's list, contact a server or activate a control.
  assert.doesNotMatch(guide, /\b(localStorage|sessionStorage|fetch|sendBeacon|saveMyTracker|adjustWatched)\b|\.click\(/);
});
