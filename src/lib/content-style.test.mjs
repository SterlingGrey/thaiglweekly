import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { contentStyle, heatTag } from '../../scripts/content-style.mjs';

const file = path => readFileSync(new URL('../../' + path, import.meta.url), 'utf8');
const { series } = JSON.parse(file('data/series.json'));
const whale = series.find(s => s.id === 'whale-store-xoxo');
const rules = series.find(s => s.id === 'under-her-rules');

test('every badge requires a dated decision tied to a released episode or film', () => {
  for (const row of [...series, ...JSON.parse(file('data/series-additions.json')).series]) {
    assert.equal(!!contentStyle(row), !!row.heat && row.heat !== 'unset', row.id);
  }
  assert.match(heatTag(whale), /tag-tame/);
  assert.match(heatTag(rules), /tag-heat/);
  for (const heat of ['unset', undefined]) {
    assert.equal(heatTag({heat, studio:'GMMTV', platforms:[{uncut:true}]}), '');
  }
});

test('a renamed label, missing review, unsafe link or future episode fails the build', () => {
  assert.throws(() => contentStyle({...whale,heat:'bold'}), /matching review/);
  assert.throws(() => contentStyle({...rules,heat_review:null}), /matching review/);
  for (const edit of [{evidence:[]}, {basis:''}, {checked:'2026-10-01'},
                      {evidence:[{episode:1,url:'javascript:bad'}]}]) {
    assert.throws(() => contentStyle({...rules,heat_review:{...rules.heat_review,...edit}}), /content style/);
  }
});

test('weekly and catalog views leave absent or contradictory labels blank', () => {
  const page=file('src/tracker-workspace.html');
  const start=page.indexOf('function contentStyleOf(');
  const code=page.slice(start,page.indexOf('async function syncFromLiveTrackerHTML',start));
  const {contentStyleOf,contentBadge}=runInNewContext(code+';({contentStyleOf,contentBadge})');
  for(const [tags,expected] of [[[],null],[['.tag-heat'],'Bold'],[['.tag-tame'],'Mainstream'],[['.tag-tame','.tag-heat'],null]]) {
    const style=contentStyleOf({querySelector:css=>tags.includes(css)});
    assert.equal(style,expected);
    if (expected) assert.ok(contentBadge(style).includes(expected));
    else assert.equal(contentBadge(style),'');
  }
  assert.equal((page.match(/contentBadge\(item\.heat\)/g)||[]).length,2);
  assert.doesNotMatch(page,/class="px-2 [^"]* heat-(?:bold|mainstream)"/);
});
