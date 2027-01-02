import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { computeCatalog } from './schedule.ts';
import { guideData, yearAhead } from '../../scripts/year-ahead.mjs';

const read = path => readFileSync(new URL('../../' + path, import.meta.url), 'utf8');
const catalog = JSON.parse(read('data/series.json'));
const now = Date.parse('2027-01-01T12:00:00+07:00');
const computed = computeCatalog(catalog, now);
const pilot = guideData(computed, now);

test('year guide follows the free Tracker pilot and every destination exists', () => {
  const html = yearAhead(computed, now);
  const ids = new Set(computed.series.map(s => s.id));
  const names = pilot.groups.map(g => g.pair);
  assert.deepEqual(names, ['MilkLove', 'NamtanFilm', 'LingOrm']);
  for (const name of names) assert.ok(html.includes('href="#'+name+'"'));
  for (const [,id] of html.matchAll(/(?:#card-|data-save=")([a-z0-9-]+)/g)) assert.ok(ids.has(id),id);
  for (const id of ['cherish','lost-in-your-eyes']) {
    assert.ok(html.includes('data-save="'+id+'"'));
    assert.ok(html.includes('#card-'+id+'"'));
  }
  assert.match(read('src/tracker-workspace.html'), /href="\/shows\/2027\/"/);
  assert.match(read('js/year-ahead.js'), /'tgw-my-tracker'/);
});

test('only verified pairing labels count, including ensemble credits and separate archive picks', () => {
  const demo = { ...computed.series.find(s => s.id === 'cherish'), derivedStatus:'upcoming', conflicts:[], pairing:'MilkLove · NamtanFilm', confidence:'announced' };
  const series = [demo,{...demo,id:'supporting',format:'gl_related'}, {...demo,id:'rumor',confidence:'fan_sourced'},
    {...demo,id:'uncertain',conflicts:[{topic:'Casting',resolved:false}]}, {...demo,id:'plot',pairing:'Other',logline:'MilkLove'}];
  const {groups} = guideData({series},now);
  assert.deepEqual(groups.map(g=>g.projects.map(s=>s.id)),[['cherish'],['cherish'],[]]);
  assert.match(yearAhead({series},now), /Announced · Date pending/);
  assert.equal(groups[2].projects.length,0);
});

test('weekly checks use seven Bangkok days, safe sources, one latest note per show', () => {
  const note = (checked,text,source='https://example.org/') => ({checked,note:text,source});
  const show = { ...computed.series[0], confidence:'confirmed', verified_updates:[
    note('2026-12-25','old'), note('2026-12-26','first'), note('2027-01-01','morning'),
    note('2027-01-01','latest & <tag>'), note('2027-01-01','unsafe','javascript:alert(1)'), note('2027-01-02','later')
  ] };
  const data={series:[show,{...show,id:'other',verified_updates:[show.verified_updates[1]]}]};
  assert.deepEqual(guideData(data,now).changes.map(u=>u.note),['latest & <tag>','first']);
  assert.match(yearAhead(data,now), /latest &amp; &lt;tag&gt;/);
  assert.deepEqual(guideData(data,Date.parse('2027-01-01T17:00Z')).changes.map(u=>u.note),['later']);
  assert.match(yearAhead(data,Date.parse('2027-01-11T00:00Z')), /No new verified updates/);
});

test('diary distinguishes studio dates from confirmed episode one and retires both', () => {
  const ep={number:1,airs_at:'2027-01-16T21:30:00+07:00'};
  const demo={...catalog.series[0],id:'demo',status:'upcoming',confidence:'confirmed',episodes:[ep]};
  const list={...catalog,series:[demo,{...demo,id:'undated',confidence:'announced'},{...demo,id:'later-episode',episodes:[{...ep,number:2}]}]};
  const events = time => guideData(computeCatalog(list,time),time).dates.map(d=>d.show?.id || d.day);
  assert.deepEqual(events(now), ['demo','2027-01-18']);
  assert.deepEqual(events(Date.parse('2027-01-16T14:31Z')), ['2027-01-18']);
  assert.deepEqual(events(Date.parse('2027-01-18T17:00Z')), []);
});

test('guide keeps stories, segments, and dated releases distinct with evidence for each', async () => {
  const { stories } = await import('../../scripts/watch-guide.mjs');
  const html = yearAhead(computed, now);
  assert.ok(stories.length >= 66);
  assert.equal(stories.filter(s => s.kind === 'Be Mine').length, 4);
  assert.equal(new Set(stories.map(s => s.slug)).size, stories.length);
  assert.deepEqual(stories.filter(s => s.pick).map(s => s.pick).sort((a,b) => a-b), [1,2,3,4,5,6,7,8,9,10]);
  for (const s of stories) {
    assert.match(s.slug,/^[a-z0-9-]+$/);
    assert.ok(html.includes('id="story-'+s.slug+'"'));
    assert.ok(s.links.length && s.text && (!s.pick || s.why));
    assert.match(s.checked,/^\d{4}-\d\d-\d\d$/);
    for (const [label,url] of s.links) {
      assert.ok(label);
      assert.equal(new URL(url).protocol, 'https:');
    }
  }
  assert.match(html,/FoVP2y29_Tk/);
  assert.match(html,/Casting show teaser/);
  assert.match(html,/Novel rights/);
  assert.match(read('scripts/newsletter-home.mjs'), /href="\/shows\/2027\/"/);
});

test('guide only converts known hours and retires dated notices in Bangkok', async () => {
  const { renderDiary } = await import('../../scripts/watch-guide.mjs');
  const diary = (day) => renderDiary(pilot.dates,day,computed);
  const first = diary('2027-01-01');
  assert.equal((first.match(/data-instant=/g)||[]).length,2);
  assert.match(first,/2027-01-06T19:00:00\+07:00/);
  assert.match(first,/2027-01-16T21:30:00\+07:00/);
  assert.match(first,/World Max Cinema at SF World Cinema/);
  assert.doesNotMatch(diary('2027-01-07'),/Ticket sale/);
  assert.doesNotMatch(diary('2027-01-17'),/World Max/);
  assert.doesNotMatch(diary('2027-01-29'),/Last Call/);
  const sample = {...computed.series[0], episodes:[{number:1,time_unverified:true,airs_at:'2027-03-10T00:00:00+07:00'}]};
  assert.doesNotMatch(renderDiary([{day:'2027-03-10',show:sample,note:'Time pending'}],'2027-03-01',computed), /data-instant/);
});
