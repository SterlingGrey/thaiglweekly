import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';
import { normalize, updateAnalytics } from '../../scripts/site-analytics.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const token = 'b'.repeat(32);
const raw = '<script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon="old"></script>';
const load = readFileSync(new URL('../../js/site-analytics.js', import.meta.url), 'utf8');

test('both tracked HTML and future template output use a single analytics loader', () => {
  updateAnalytics(root, true);
  for (const html of ['<body>Words</body>', 'Words</html>', 'Words', raw + 'Words' + raw]) {
    const first = normalize(html, 'newsletter/issue-999/index.html', token);
    assert.equal(first.match(/site-analytics\.js/g)?.length, 1);
    assert.equal(normalize(first, 'newsletter/issue-999/index.html', token), first);
    assert.equal(normalize(first, 'newsletter/issue-999/index.html', ''), html.replaceAll(raw, ''));
    assert.doesNotMatch(first, /cloudflareinsights/);
  }
});

test('unlisted chapters, drafts and previews stay unmeasured, including with legacy markup', () => {
  const sealed = '<meta name="robots" content="noindex,nofollow">';
  assert.equal(normalize(sealed + raw, 'originals/chapter.html', token), sealed);
  assert.equal(normalize(raw, 'essays/preview/index.html', token), '');
  assert.equal(normalize(raw, 'newsletter/issue-100-draft.html', token), '');
  assert.match(normalize(sealed, 'newsletter/issue-100/welcome/index.html', token), /site-analytics/);
});

test('only the live site starts the configured beacon and reinjection is harmless', () => {
  for (const origin of ['https://thaiglweekly.com', 'https://example.org', 'http://127.0.0.1:8815', 'null']) {
    const seen = [];
    const document = {
      currentScript: { dataset: { siteToken: token } },
      querySelector: selector => seen.find(el => selector === 'script[src="' + el.src + '"]'),
      createElement: () => ({ dataset: {} }),
      head: { appendChild: el => seen.push(el) },
    };
    for (let n = 0; n < 2; n++) runInNewContext(load, { location: { origin }, document });
    assert.equal(seen.length, origin === 'https://thaiglweekly.com' ? 1 : 0);
    if (seen.length) {
      assert.equal(seen[0].src, 'https://static.cloudflareinsights.com/beacon.min.js');
      assert.deepEqual(JSON.parse(seen[0].dataset.cfBeacon), { token });
    }
  }
});
