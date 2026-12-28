import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';

const root = new URL('../../', import.meta.url);
const read = path => readFileSync(new URL(path,root),'utf8');
const players = html => Array.from(html.matchAll(/<audio\b[^>]*src="([^"]+)"/g), match => match[1]);
const listen = read('listen/index.html');
const permitted = {
  'one.mp3': 'b153f6ec10d8aadf4a942fd73de3d109b6add65bf107c35fcc4ed633b539098d',
  'three.mp3': 'd939913c03511993dd1edd174ba6ff23668ffab78dc22a6f991dc32c058a9630',
  'two.mp3': '9bdb1fc7dbfa21aece3fea55c8e92ff1e649860546608ee7607e2c2a81a481d5',
  'steph.jpg': '23e1ff658748c3238acce23463c70b435d9179ea4ec241b37cf42eae3422bc61',
  'three.jpg': '2e8a72b1ef1b3544670c7a04ee40abbc9777b4cd4bbc96109d112525792d45d1',
};

test('Listen includes the approved images and all three approved opening recordings', () => {
  const media = new URL('listen/media/',root);
  assert.deepEqual(readdirSync(media).sort(),Object.keys(permitted).sort());
  for (const [file,hash] of Object.entries(permitted)) {
    const bytes=readFileSync(new URL(file,media));
    assert.equal(createHash('sha256').update(bytes).digest('hex'),hash,file);
  }
  assert.deepEqual(players(listen),['/listen/media/one.mp3','/listen/media/two.mp3','/listen/media/three.mp3']);
  assert.equal(listen.split('Read by Steph. Synthetic voice.').length-1,3);
  assert.doesNotMatch(listen,/Coming December 28|third reading arrives/);
  assert.ok(listen.includes('href="/originals/material-breach-cold-open.html"'));
  const excerpt = read('originals/material-breach-cold-open.html');
  assert.match(excerpt, /fluent in every syllable\./);
  assert.doesNotMatch(excerpt, /Bangkok was waiting/);
  assert.doesNotMatch(listen,/autoplay|noindex|private listening|inactive|localhost|127\.0\.0\.1|\/premium\//i);
});
test('Books and text samples play the right openings and link back to Listen', () => {
  for(const [book,files] of [
    ['one',['the-ledger-and-the-rose.html','originals/the-ledger-and-the-rose-cold-open.html']],
    ['two',['terms-of-surrender.html','terms-of-surrender-opening.html']],
    ['three',['originals/material-breach-cold-open.html']]
  ]) {
    for(const path of files) {
      const html=read(path);
      assert.deepEqual(players(html),['/listen/media/'+book+'.mp3'],path);
      assert.ok(html.includes('href="/listen/"'),path);
      assert.ok(html.includes('Read by Steph. Synthetic voice.'),path);
    }
  }
  for (const path of ['index.html','originals.html','scripts/newsletter-home.mjs']) {
    assert.ok(read(path).includes('href="/listen/"'),path);
  }
  assert.ok(read('sitemap.xml').includes('<loc>https://thaiglweekly.com/listen/</loc>'));
});
