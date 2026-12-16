import test from 'node:test';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const books = ['the-ledger-and-the-rose', 'terms-of-surrender', 'material-breach', 'tide-and-shadow'];

function imageTags(html, slug) {
  const tags = {};
  for (const key of ['og:image', 'twitter:image', 'og:image:alt', 'twitter:image:alt']) {
    const matches = [...html.matchAll(new RegExp(`(?:property|name)="${key}" content="([^"]+)"`, 'g'))];
    assert.equal(matches.length, 1, slug + ' ' + key);
    tags[key] = matches[0][1];
  }
  return tags;
}

test('Book pages share distinct full-size covers, including after a metadata rebuild', t => {
  // Standalone pages are checked in and also processed in place during root builds.
  const out = mkdtempSync(join(tmpdir(), 'book-previews-'));
  t.after(() => rmSync(out, { recursive: true, force: true }));
  const cards = new Set();
  for (const slug of books) {
    const file = slug + '.html';
    const html = readFileSync(join(root, file), 'utf8');
    const tags = imageTags(html, slug);
    const asset = 'assets/social/' + slug + '-v1.png';
    const png = readFileSync(join(root, asset));
    assert.equal(png.toString('ascii', 1, 4), 'PNG');
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1200, 630]);
    cards.add(createHash('sha256').update(png).digest('hex'));
    assert.equal(tags['og:image'], 'https://thaiglweekly.com/' + asset);
    assert.equal(tags['twitter:image'], tags['og:image']);
    assert.equal(tags['twitter:image:alt'], tags['og:image:alt']);
    const title = slug === 'tide-and-shadow' ? 'Tide &amp; Shadow' : slug.replaceAll('-', ' ');
    assert.ok(tags['og:image:alt'].toLowerCase().startsWith(title.toLowerCase()));
    writeFileSync(join(out, file), html.replace(/<!-- SOCIAL PREVIEW START -->[\s\S]*?<!-- SOCIAL PREVIEW END -->/, ''));
  }
  assert.equal(cards.size, books.length);
  execFileSync(process.execPath, ['scripts/inject-social-meta.mjs'], {
    cwd: root, env: { ...process.env, SITE_OUT: relative(root, out) },
  });
  for (const slug of books) {
    const file = slug + '.html';
    const built = readFileSync(join(out, file), 'utf8');
    assert.deepEqual(imageTags(built, slug), imageTags(readFileSync(join(root, file), 'utf8'), slug));
  }
});
