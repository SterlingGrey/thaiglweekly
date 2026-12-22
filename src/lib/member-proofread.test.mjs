import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const page=name=>readFileSync(new URL('../../'+name,import.meta.url),'utf8');
test('policy pages keep the membership name separate from Tracker verification',()=>{
 for(const name of ['privacy.html','terms.html','refund.html']){
  const html=page(name);
  assert.doesNotMatch(html,/Verification details|Recent updates and outstanding checks|Full Access/);
  if(name!=='privacy.html'){
   assert.match(html,/Premium is /);
   assert.match(html,/\$4 a month/);
  }
 }
 for(const name of ['privacy.html','audience.html'])assert.doesNotMatch(page(name),/Through December 19, 2026, Eastern time, we are testing/);
});
test('the archive keeps year and episode count separate, with no duplicate style badge',()=>{
 for(const name of ['src/tracker-workspace.html','tracker.html','tracker2.html']){
  const src=page(name);
  const fn=src.slice(src.indexOf('function cardSchedule('),src.indexOf('const entry = (node,shelf)'));
  const format=runInNewContext('('+fn+')',{read:()=> 'This week'});
  const meta=(...parts)=>({querySelector:()=>({children:parts.map(textContent=>({textContent,classList:{contains:()=>textContent==='Bold'}}))})});
  assert.equal(format(meta('GMMTV · 2024','Bold','12 eps')),'GMMTV · 2024 · 12 eps');
  assert.equal(format(meta('GMMTV · 2024','')),'GMMTV · 2024');
  assert.equal(format({querySelector:()=>null}),'This week');
  assert.match(src,/scheduleText:escapeHTML\(cardSchedule\(node\)\)/);
 }
});
test('Tracker checks retire obsolete release notes',()=>{
 const html=page('tracker-classic.html');
 assert.match(html,/Verification details/);
 const notes=JSON.parse(page('data/series.json')).review_status.unresolved;
 for(const {id,note} of notes){
  if(id==='buy-my-boss')assert.doesNotMatch(note,/Premiere airtime still awaits/);
  if(id==='love-bound')assert.doesNotMatch(note,/episode 1 of 10/);
  if(id==='love-on-hire')assert.doesNotMatch(note,/lists full episodes 1–4/);
 }
});
