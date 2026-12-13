import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const file = name => readFileSync(new URL('../../' + name, import.meta.url),'utf8');
const js = file('js/reading-pilot.js');
const start = Date.parse('2026-12-15T19:00:00Z');

function setup({ origin = 'https://thaiglweekly.com', pathname = '/essays/freen-on-her-own-terms/',
                 hidden = false, navigator = {}, time = start, hasArticle = true, restricted = false } = {}) {
  const handlers = {}, packets = [];
  const events = { addEventListener(name, fn) { handlers[name] = fn; }, removeEventListener(name) { delete handlers[name]; } };
  const paragraphs = Array.from({length:8}, (_, i) => ({textContent: 'Paragraph ' + i}));
  const article = {querySelector:()=>null,querySelectorAll:()=>paragraphs};
  const document = {...events, visibilityState:hidden?'hidden':'visible',
     querySelector:s=>s==='main article'?(hasArticle?article:null):restricted};
  let run, observe, stopped = false;
  runInNewContext(js, {
    window:events, document, navigator, location:{ origin,pathname }, performance:{ now:()=>time },
    Date:class extends Date { static now(){return time;} },
    IntersectionObserver:class { constructor(fn){observe=fn;} observe(){} disconnect(){stopped=true;} },
    setInterval:fn=>{run=fn;return 1;}, clearInterval:()=>{},
    fetch:async (url,opts)=>{
      assert.equal(opts.credentials,'omit'); assert.equal(opts.referrerPolicy,'no-referrer');
      assert.equal(opts.mode,'cors'); assert.equal(opts.keepalive,true);
      assert.match(url,/^https:\/\/[^/?]+\.workers\.dev\/count$/);
      assert.match(opts.body,/^freen:\d{1,2}:[01]{10}$/);
      packets.push(opts.body.split(':'));
    }
  });
  return {
    packets, active:()=>!!run && !stopped,
    advance:n=>{for(let i=0;i<n;i++){time+=1000;run();}},
    show:(i,b=true)=>observe([{target:paragraphs[i],isIntersecting:b,intersectionRatio:b?1:0}]),
    hide(b){document.visibilityState=b?'hidden':'visible';handlers.visibilitychange();},
    seconds:()=>packets.reduce((a,p)=>a+Number(p[1]),0),
    hits:i=>packets.reduce((a,p)=>a+Number(p[2][i]),0),
  };
}
test('hidden tabs pause, summaries resume without repeating reach milestones',()=>{
  const t=setup({hidden:true});
  assert.equal(t.packets.length,0); t.hide(false); t.advance(3);
  t.show(0); t.advance(10); t.hide(true); t.advance(100); t.hide(false);
  t.show(0,false);t.show(5);t.advance(50); t.show(7);t.hide(true); t.hide(true);
  assert.equal(t.seconds(),60);
  for(const i of [0,1,4,5,6,7]) assert.equal(t.hits(i),1);
  for(const i of [2,3,8,9]) assert.equal(t.hits(i),0);
});
test('counts only visible prose, caps foreground time and ends on schedule',()=>{
  const t=setup();t.advance(60);t.show(0);t.advance(1800);
  assert.equal(t.seconds(),1800);assert.equal(t.hits(9),1);assert.equal(t.active(),false);
  const last=setup({time:Date.parse('2026-12-20T04:59:58Z')});last.advance(2);assert.equal(last.active(),false);
});
test('skip private pages, invitations, opt-outs and nonproduction URLs',()=>{
  for(const input of [{origin:'http://127.0.0.1:8815'},{restricted:true},{hasArticle:false},
    {pathname:'/newsletter/issue-001/'},{pathname:'/tracker/'},{navigator:{globalPrivacyControl:true}},
    {navigator:{doNotTrack:'1'}},{time:Date.parse('2026-12-20T05:00:00Z')}]){
    assert.equal(setup(input).active(),false);
  }
  assert.doesNotMatch(js,/localStorage|sessionStorage|document\.cookie|location\.href|userAgent|randomUUID/);
});
test('public methodology file stays fixed and the notice keeps readership reports private',()=>{
  assert.equal(file('data/analytics.txt').trim(), 'Thai GL Weekly · Site measurement\n\nRead how we count visits and page views at https://thaiglweekly.com/audience.html');
  assert.match(file('privacy.html'),/Our readership reports are private/);
  assert.match(file('audience.html'),/We keep our reports private/);
});
