import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {randomUUID} from 'node:crypto';
const read=path=>readFileSync(new URL('../../'+path,import.meta.url),'utf8');
test('free Tracker handoff requires the intended origin and parent, one use, no saved shows in URLs',()=>{
 const target='https://premium.thaiglweekly.com';
 let current=1000,url,receive;
 const storage=new Map([['tgw-my-tracker','original']]);
 const localStorage={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
 const out=[];
 const parent={postMessage:(answer,origin)=>{assert.equal(origin,target);out.push(answer.selection)}};
 const context={window:{},parent,top:parent,crypto:{randomUUID},location:{assign:value=>url=value},localStorage,
   Date:{now:()=>current},addEventListener:(type,handler)=>receive=handler};
 runInNewContext(read('join/selection.js'),context);
 runInNewContext(read('join/receipt.js'),context);
 const pick={follows:['under-her-rules'],watched:{'under-her-rules':[1,2]},savedStories:[]};
 const start=()=>{context.window.bringWeeklySelection(pick);assert.match(url,/^https:\/\/premium\.thaiglweekly\.com\/#bring-[a-f0-9-]{36}$/);return url.split('bring-')[1]};
 const send=(receipt,origin=target,source=parent)=>receive({source,origin,data:{type:'weekly:request',mode:'open',receipt,request:'test'}});
 const id=start();
 send(id,'https://example.org');send(id,target,{});assert.equal(out.length,0);
 send(id);assert.deepEqual(structuredClone(out[0].items),pick);
 send(id);assert.equal(out[1],null);
 const late=start();current+=1200001;send(late);assert.equal(out[2],null);
 assert.equal(storage.get('tgw-my-tracker'),'original');
});
test('free edition has no Stripe checkout or member files and explains renewal, cancellation and email',()=>{
 const offer=read('join/offer.js'),html=read('join/index.html');
 assert.match(offer,/Stay on the free side/);assert.match(offer,/Renews monthly until you cancel/);
 assert.match(html,/premium\.thaiglweekly\.com/);
 assert.doesNotMatch(offer+html,/checkout\.stripe|\/api\/checkout|\/api\/outtakes|_SECRET|_KEY|@example\.com|Private preview/);
 assert.match(read('terms.html'),/Monday newsletter, free Tracker and public stories stay free/);
 assert.doesNotMatch(read('terms.html'),/Starts in December/);
});

test('Still Rolling and saved stories have separate places on the offer',()=>{
 const offer=read('join/offer.js');
 assert.match(offer,/\['film','Still Rolling','Watch 12 captioned outtakes/);
 assert.match(offer,/\['read','Your reading list','Save stories for later/);
 assert.doesNotMatch(offer,/Reading list and private films/);
});
