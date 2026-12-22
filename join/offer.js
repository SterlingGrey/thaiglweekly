import {nextUp} from './next-up.mjs';
const $=id=>document.getElementById(id);
const icons={
 film:'M3 4h18v16H3zM3 8h18M3 16h18M8 4v4m8-4v4M8 16v4m8-4v4M11 10l3 2-3 2z',
 crown:'M3 6l5 5 4-8 4 8 5-5-2 11H5L3 6ZM6 21h12',
 arrow:'M4 12h16m-6-6 6 6-6 6',back:'M20 12H4m6-6-6 6 6 6',
 save:'M6 3h12v18l-6-4-6 4V3Z',done:'m5 12 4 4L19 6',
 external:'M7 17 18 6M8 6h10v10',remove:'m6 6 12 12M18 6 6 18',
 devices:'M11 17H3V5h14v3M2 20h9M15 10h7v11h-7z',
 calendar:'M3 5h18v16H3zM3 10h18M8 3v4m8-4v4M7 14h2m3 0h2m3 0h1M7 17h2m3 0h2',
 read:'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14',
 star:'M12 2Q12 12 22 12Q12 12 12 22Q12 12 2 12Q12 12 12 2Z'
};
const icon=name=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[name]}"/></svg>`;
const button=(action,label,style='',extra='')=>`<button type="button" data-action="${action}" class="${style}" ${extra}>${label}</button>`;
const wordmark='Thai<span>GL</span>Weekly';
const members='https://premium.thaiglweekly.com';
const preview=false;
const tracker='/tracker.html#my-tracker-panel';
const contextKey='tgw-offer-context';
const esc=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
let shows=[];
try {
 const response=await fetch('/data/series.json',{credentials:'omit',redirect:'error'});
 if(!response.ok)throw Error();
 shows=(await response.json()).series.map(row=>({...row,episodes:row.episodes||[],listing:null,
  image:/^assets\/series\/[-a-z0-9_.]+$/i.test(row.image?.url)?'/'+row.image.url:null}));
}catch{}
if(!shows.length){
 $('screen').innerHTML='<h1>Thai GL Weekly Premium</h1><p>We couldn’t load your free list. You can try again later or sign in without copying it.</p><p>$4 USD monthly until cancelled. The Monday newsletter and Tracker stay free.</p><a class="btn" href="https://premium.thaiglweekly.com/">Continue to sign in</a>';
 throw Error('Catalog unavailable');
}
const stories=JSON.parse($('stories').textContent);
function read(key,fallback,tab=false){
 try{return JSON.parse((tab?sessionStorage:localStorage).getItem(key))??fallback}catch{return fallback}
}
const context=read(contextKey,{},true);
const story=context.until>Date.now()&&stories.find(s=>s.id===context.story);
const backURL=story?story.url:context.tracker&&context.until>Date.now()?tracker:'/';
const backLabel=story?'Back to the story':backURL===tracker?'Back to My Tracker':'Back to the magazine';
let list=[],member=false;
const quantity=()=>list.length+' show'+(list.length===1?'':'s');
function readList(){
 const selections=read('tgw-my-tracker',{})||{};
 list=shows.filter(s=>['Want to watch','Watching','Finished','Rewatching'].includes(selections[s.id])).map(s=>{
  const rewatch=selections[s.id]==='Rewatching';
  const a=read((rewatch?'glw_rewatch_':'glw_')+s.id,[]);
  const marks=[...new Set((Array.isArray(a)?a:[]).filter(n=>Number.isInteger(n)&&n>0&&n<=(s.total_episodes||500)))];
  return {s,marks,rewatch};
 });
 member=read('tgw-member-view',0)===1;
}
function next({s,marks}){
 const {n,status,gap}=nextUp(s,marks);
 if(status==='premiere')return 'Premiere to come';
 if(status==='unknown')return 'On your watchlist';
 if(status==='finished')return 'All episodes watched';
 if(['disputed','pending'].includes(status))return 'Waiting for confirmation';
 return (gap?'Catch up':status==='later'?'Coming up':'Up next')+' · Episode '+n;
}
function phone(){
 const sample=!list.length;
 const items=sample?[{s:shows.find(s=>s.id==='under-her-rules')||shows[0],marks:[1,2,3,4,5]}]:list;
 const {s,marks}=items[0],max=s.total_episodes;
 const count=marks.length+(max?' of '+max:'')+' episodes watched';
 const more=items.slice(1,3).map(item=>`<b>${esc(item.s.title)}</b><small>${next(item)}</small>`).join('');
 const poster=story?story.image:s.image;
 return `<section class="preview"><div class="tag">${icon(story?'read':'devices')} ${story?'Your reading list':sample?'A sample member’s phone':'Your list on a second device'}</div>
 <div class="phone"><div class="speaker"></div><div class="brandrow"><div class="brand">${wordmark}</div><div class="tag">Premium</div></div>
 <div class="phoneimage">${poster?`<img src="${esc(poster)}" alt="" style="--pos:${story?story.fit:23}%">`:icon(story?'read':'star')}</div>
 <div class="kicker tagline">${story?esc(story.kind):next(items[0])}</div>
 <h3>${esc(story?story.title:s.title)}</h3>
 ${story?`<p>${esc(story.description)}</p><div class="more"><b>${icon('save')} Ready to read later</b><small>On any device where you sign in.</small></div>`:
 `<p>${count}</p>${max?`<div class="progress"><i style="width:${marks.length*100/max}%"></i></div>`:''}
 <div class="more">${more||`<b>Your watchlist</b><small>${esc(s.pairing||s.studio||'Thai GL Weekly')}</small>`}
 ${items.length>3?`<small>And ${items.length-3} more</small>`:''}</div>`}
 </div><p>${story?'Your story stays free to read.':sample?'Try it with a show from the free Tracker.':'This preview uses the checkmarks in your free Tracker.'}</p>
 <a class="text" href="${story?backURL:sample?'/tracker.html':tracker}">${story?backLabel:sample?'Choose my shows':'Edit my free list'}</a></section>`;
}
function offer(){
 $('mast').innerHTML=`<a href="/" class="brand" aria-label="Thai GL Weekly home">${wordmark}</a>
 <nav class="links" aria-label="Main"><a href="/" class="extra">Magazine</a><a href="${tracker}" class="tracker"><span><span class="mobileLabel">My </span>Tracker</span>${list.length?`<span class="count">${list.length}</span>`:''}</a>
 ${member?`<a href="${members}/" class="pass">${icon('crown')} My Premium</a>`:`<span class="pass">${icon('crown')} Premium</span>`}</nav>`;
 const lead=story?'Keep a story you love.':member?'Bring your shows along.':'Pick up where <br>you left off.';
 const deck=story?'Put “'+esc(story.title)+'” on your reading list. When you’re ready, it’ll be there.':
  list.length?'You’ve saved '+quantity()+' here. With Premium, your list goes wherever you sign in.':'Start on your laptop. Open your phone later and see exactly which episode comes next.';
 const perks=[
  ['devices','One watchlist on every device','Keep your shows and episode progress together.'],
  ['film','Still Rolling','Watch 12 captioned outtakes from our short films.'],
  ['calendar','Your own calendar','See upcoming episodes from the shows you follow in Apple or Google Calendar.'],
  ['star','Tonight in Bangkok','See what’s on in your time zone. The guide is on the site, with no extra email.'],
  ['read','Your reading list','Save stories for later and pick them up on any device.']
 ];
 return `<a class="back" href="${backURL}">${icon('back')} ${backLabel}</a><div class="offer">
 <section class="intro"><div class="opener"><div class="kicker">Thai GL Weekly Premium</div><h1>${lead}</h1><p>${deck}</p><a href="#choices" class="mobile-price">${member?"Review my choices":"$4 a month · See what’s included"} ${icon("arrow")}</a></div>
 <div id="choices" class="perks">${perks.map(([ic,title,text])=>`<div class="perk${ic==='film'?' screening':''}">${icon(ic)}<div>${ic==='film'?'<span class="film-label">Members only</span>':''}<b>${title}</b><p>${text}</p></div></div>`).join('')}</div>
 <div class="bottom">${member?'':'<div class="price"><strong>$4 USD a month</strong><span>About 92¢ a week</span></div>'}
 <div class="actions">${button('join',(member?'Review my choices':'Join Premium')+icon('arrow'),'btn')}<a href="${backURL}" class="text">${member?backLabel:'Stay on the free side'}</a></div>
 <small>${member?'Your free Tracker stays on this device.':'Monthly renewal. Cancel anytime. The articles, Monday newsletter and free Tracker stay free.'}</small>
 ${member?'':`<a class="text" href="${members}/">Already a member? Sign in</a>`}</div>
 </section>${phone()}</div>`;
}
function review(){
 const sample=false;
 return button('back',icon('back')+'Back to Premium','back')+`<section class="membership panel">
 <div class="tag">${icon('crown')} ${'Thai GL Weekly Premium'}</div>
 <h1>${story?'Save this story?':list.length||sample?'Bring your shows with you?':'Start your watchlist'}</h1>
 ${story?`<label class="check"><input id="save" type="checkbox" checked><span><b>Add to my reading list</b><small>${esc(story.title)}</small></span></label>`:''}
 ${list.length?`<label class="check"><input id="transfer" type="checkbox" ${story?'':'checked'}><span><b>Bring ${quantity()} into Premium</b><small>${list.map(({s})=>esc(s.title)).join(' · ')}</small></span></label>
 <p class="fine">Only saved titles and checked episodes are copied. ${list.some(i=>i.rewatch)?'For replays, we use your rewatch checkmarks. ':''} Existing progress stays in place. Your free list stays in this browser either way.</p>`:
 sample?'<label class="check"><input id="sample" type="checkbox" checked><span><b>Try a sample watchlist</b><small>Under Her Rules, through episode 5. This example leaves your free Tracker alone.</small></span></label>':
 story?'':'<p>Choose your first shows in Premium or save some in the free Tracker first.</p>'}
 ${member?'':'<div class="order wide"><b>Thai GL Weekly Premium</b><b>$4/month</b></div>'}
 <small>${member?'Only the items you choose will be added to your account.':'Sign in and confirm $4 USD a month on Stripe. Renews monthly until you cancel.'}</small>
 <div id="problem" role="alert"></div><div class="actions">${button('enter',(member?'Open My Premium':'Continue to sign in')+icon('arrow'),'btn')}
 <a class="text" href="${backURL}">${member?backLabel:'Stay on the free side'}</a></div></section>`;
}
function enter(control){
 const items={savedStories:$('save')?.checked?[story.id]:[],watched:{},follows:[]};
 if($('transfer')?.checked)for(const {s,marks} of list){
   items.follows.push(s.id);if(marks.length)items.watched[s.id]=marks;
 }
 if(items.follows.length>100){$('problem').textContent='Premium can hold 100 shows. You can continue without copying your list.';return}
 const selected=items.follows.length||items.savedStories.length;
 try{
   if(selected){window.bringWeeklySelection(items);return}
 }catch{
   if(selected){$('problem').textContent='This browser can’t copy your list. Uncheck your selections to continue.';return}
 }
 control.disabled=true;
 location.assign(members+'/');
}
function render(reviewing=false){
 readList();$('screen').innerHTML=reviewing?review():offer();
 window.scrollTo(0,0);$('screen').focus({preventScroll:true});
}
document.addEventListener('click',e=>{
 const control=e.target.closest('button[data-action]');if(!control)return;
 if(control.dataset.action==='enter')enter(control);else render(control.dataset.action==='join');
});
window.addEventListener('pageshow',e=>{if(e.persisted)render()});
render();
