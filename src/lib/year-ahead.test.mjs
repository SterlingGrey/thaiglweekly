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
