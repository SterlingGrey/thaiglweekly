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
