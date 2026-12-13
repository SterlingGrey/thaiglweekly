import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const series = JSON.parse(readFileSync(new URL('../../data/series.json',import.meta.url),'utf8')).series;

test('editorial viewing links are title-specific, sourced and labelled for the reader', () => {
  for (const show of series) {
    const routes = show.platforms.filter(p => p.link_label);
    if (!routes.length) continue;
    assert.equal(show.platforms.filter(p => p.preferred && p.url).length, 1, show.id);
    for (const p of routes) {
      const target = new URL(p.url);
      assert.equal(target.protocol, 'https:');
      assert.ok(target.pathname.length>1 && !target.username && !target.password);
      assert.ok(show.sources.some(s => s.url === p.url && /^\d{4}-\d{2}-\d{2}$/.test(s.checked)), show.id);
      if (target.pathname.startsWith('/th-en/')) assert.match(p.link_label,/Thailand/);
      if (p.name === 'YouTube') assert.match(target.searchParams.get('v') || '',/^[a-zA-Z0-9_-]{11}$/);
    }
  }
  for (const id of ['gap','the-loyal-pin']) {
    const link = series.find(s=>s.id===id).platforms.find(p=>p.preferred);
    assert.equal(link.name, 'YouTube');
    assert.match(link.link_label,/Ep\. 1/);
  }
});

test('season, edition and regional links distinguish the actual viewing destination', () => {
  const route = id => series.find(s => s.id === id).platforms.find(p => p.preferred);
  for (const id of ['play-park', 'fulfill', 'the-cheese-sisters']) {
    assert.equal(new URL(route(id).url).hostname, 'www.netflix.com');
    assert.match(route(id).link_label, /Thailand/);
  }
  for (const id of ['like-a-palette', 'b-friend', 'player']) {
    assert.equal(route(id).uncut, true, id);
  }
  assert.match(route('i-am-devil').link_label, /Director’s cut/);
  assert.match(route('i-am-devil-season-2').link_label, /Season 2/);
  assert.notEqual(route('i-am-devil').url, route('i-am-devil-season-2').url);
  assert.match(route('heart-code').link_label, /premiere event/);
  const unlimited = series.find(s => s.id === 'unlimited-love');
  assert.ok(!unlimited.platforms.some(p => p.url?.includes('/3seq6ij1s9yuzhd')), 'Different production with the same English title');
});
