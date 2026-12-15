import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const html = path => readFileSync(new URL('../../' + path, import.meta.url), 'utf8');
const route = 'shop/wallpapers/';
const page = html(route + 'index.html');
test('Wallpaper gallery has ten small previews, the film, all six sizes and no paid archive', () => {
  const files = [...page.matchAll(/<a href="(art\/\d\d.webp)" class="preview"/g)].map(match => match[1]);
  assert.equal(new Set(files).size, 10);
  assert.equal(files.length, 10);
  assert.match(page, /href="wallpapers.mp4"/);
  assert.match(page, /<b>\$5<\/b>/);
  assert.equal((page.match(/<th scope="row">/g)||[]).length, 6);
  const dir = new URL('../../' + route, import.meta.url);
  assert.deepEqual(readdirSync(dir, {recursive:true}).sort(), ['index.html','art','collection.js','collection.css','wallpapers.mp4', ...files].sort());
  for (const f of files) {
    const data = readFileSync(new URL(f,dir));
    assert.equal(data.subarray(8,12).toString(), 'WEBP');
    assert.ok(data.length < 150000);
  }
});
test('Shop and Books link directly to the canonical wallpaper gallery', () => {
  for (const file of ['shop/index.html','scripts/newsletter-home.mjs','index.html']) {
    assert.ok(html(file).includes('href="/'+route+'"'),file);
  }
  assert.ok(html('sitemap.xml').includes('<loc>https://thaiglweekly.com/'+route+'</loc>'));
  assert.ok(page.includes('rel="canonical" href="https://thaiglweekly.com/'+route+'"'));
  assert.ok(page.includes('property="og:image" content="https://thaiglweekly.com/assets/social/wallpapers-v1.png"'));
});

test('The free pair is a direct download, separate from both paid checkout buttons', async () => {
  const { createHash } = await import('node:crypto');
  const pair = page.match(/<section [^>]*id="free-wallpapers"[^>]*>([\s\S]*?)<\/section>/)?.[1];
  assert.ok(pair);
  assert.match(pair, /Black Baccara/);
  assert.match(pair, /Ledger and the River/);
  assert.match(pair, /six sizes/);
  assert.doesNotMatch(pair, /<form|<input|onclick/i);
  const zip = '/downloads/ledger-wallpaper-free-pair-12.zip';
  assert.ok(pair.includes('href="' + zip + '" download'));
  const bytes = readFileSync(new URL('../..' + zip, import.meta.url));
  assert.equal(createHash('sha256').update(bytes).digest('hex'),
    '6acfd642e6faef91117f851383d4ebeed650aa9cd18ca404552694b32e3f0452');
  assert.equal((page.match(/<form method="post" action="https:\/\/tgw-wallpaper-delivery\.se-1a1\.workers\.dev\/buy">/g) || []).length, 2);
  assert.equal((page.match(/Buy the pack · \$5/g) || []).length, 2);
});
