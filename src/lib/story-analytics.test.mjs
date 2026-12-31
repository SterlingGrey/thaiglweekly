import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { normalize } from '../../scripts/site-analytics.mjs';

const page = readFileSync(new URL('../../out-of-office.html', import.meta.url), 'utf8');
const loader = readFileSync(new URL('../../js/site-analytics.js', import.meta.url), 'utf8');
const token = 'a'.repeat(32);
test('gift page retains original routes and restrictive policy with scoped analytics', () => {
  for (const url of [
    'downloads/out-of-office/Out-of-Office-Sterling-Grey.epub',
    'downloads/out-of-office/Out-of-Office-Sterling-Grey.pdf',
    'https://dl.bookfunnel.com/qjdamwvk5n',
    'https://read.bookfunnel.com/read/qjdamwvk5n',
  ]) assert.ok(page.includes('href="' + url + '"'));
  assert.ok(page.includes('id="adult-gate"'));
  assert.ok(page.includes("script-src https://thaiglweekly.com/js/site-analytics.js https://static.cloudflareinsights.com/beacon.min.js;"));
  assert.ok(page.includes("default-src 'none'"));
  assert.ok(page.includes("form-action 'none'"));
  const normalized = normalize(page, 'out-of-office.html', token);
  assert.equal(normalized.match(/src="\/js\/site-analytics.js"/g).length, 1);
  assert.equal(normalize(normalized, 'out-of-office.html', token), normalized);
  assert.ok(!normalize(page, 'out-of-office.html', '').includes('data-site-token='));
});
test('gift page beacon loads only for production and respects privacy signals', () => {
  for (const [origin, navigator, framed, expected] of [
    ['https://thaiglweekly.com', {}, false, 1],
    ['https://thaiglweekly.com', {globalPrivacyControl:true}, false, 0],
    ['https://thaiglweekly.com', {doNotTrack:'1'}, false, 0],
    ['https://thaiglweekly.com', {}, true, 0],
    ['http://localhost:8080', {}, false, 0],
  ]) {
    const scripts = [];
    const self = {};
    runInNewContext(loader, {
      location: {origin, pathname:'/out-of-office.html'},
      navigator, window:{self, top:framed ? {} : self},
      document: {
        currentScript:{dataset:{siteToken:token}},
        querySelector:()=>null,
        createElement:()=>({dataset:{}}),
        head:{appendChild:s=>scripts.push(s)},
      },
    });
    assert.equal(scripts.length, expected);
    if (expected) assert.equal(scripts[0].src, 'https://static.cloudflareinsights.com/beacon.min.js');
  }
});
