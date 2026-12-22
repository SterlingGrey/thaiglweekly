(() => {
 'use strict';
 const members='https://premium.thaiglweekly.com';
 const hint='tgw-member-view',context='tgw-offer-context';
 function signed(){try{return localStorage.getItem(hint)==='1'}catch{return false}}
 function update(){
   const ready=signed();
   document.querySelectorAll('[data-weekly-door]').forEach(link=>{
     const text=ready?'My Premium':'Premium';
     link.href=ready?members+'/':'/join/';
     link.setAttribute('aria-label',text);link.title=text;
     link.querySelector('span').textContent=text;
   });
   document.querySelectorAll('[data-weekly-invite]').forEach(link=>{
     const kind=link.dataset.weeklyInvite;
     link.querySelector('strong').textContent=ready?
       (kind==='story'?'Save to my reading list':kind==='tracker'?'Bring these shows into Premium':'Open My Premium'):
       (kind==='story'?'Save this story for later':kind==='tracker'?'Want this list on all your devices?':'Take your watchlist with you');
     link.querySelector('small').textContent=ready?
       (kind==='tracker'?'Review my free list before copying':kind==='story'?'Keep this article in My Premium':'Go to my watchlist and reading list'):
       (kind==='story'?'Explore the Premium reading list':'Explore Premium · $4 a month');
     link.href=ready&&kind==='home'?members+'/':'/join/';
   });
 }
 const panel=document.getElementById('my-tracker-panel');
 if(panel){
   const invite=()=>{
     const template=document.getElementById('weekly-prompt');
     if(template&&!panel.querySelector('[data-weekly-invite]')&&panel.querySelector('ul li'))
       panel.append(template.content.cloneNode(true));
     update();
   };
   new MutationObserver(invite).observe(panel,{childList:true});
   invite();
   const jump=()=>{if(location.hash==='#my-tracker-panel'&&typeof openMyTracker==='function')openMyTracker()};
   addEventListener('load',jump);addEventListener('hashchange',jump);
 }
 const nav=document.querySelector('nav[data-site-navigation]');
 if(nav){
   const crown=()=>{
     const bar=nav.querySelector('.tgw-bar');
     if(!bar||bar.querySelector('[data-weekly-door]'))return;
     const shortcut=nav.querySelector('[data-weekly-door]').cloneNode(true);
     shortcut.classList.add('weekly-shortcut');
     bar.firstElementChild.after(shortcut);
     update();
   };
   crown();
   new MutationObserver(crown).observe(nav,{childList:true});
 }
 document.addEventListener('click',e=>{
   const link=e.target.closest('[data-weekly-invite],[data-weekly-door]');
   if(!link||e.defaultPrevented||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
   try{
     sessionStorage.removeItem(context);
     const story=link.dataset.story;
     if(story&&signed()){
       window.bringWeeklySelection({savedStories:[story],follows:[],watched:{}});
       e.preventDefault();return;
     }
     if(link.dataset.weeklyInvite==='story'||link.dataset.weeklyInvite==='tracker'){
       sessionStorage.setItem(context,JSON.stringify({story,tracker:!story,until:Date.now()+1200000}));
     }
   }catch{/* The offer works without access to device storage. */}
 });
 addEventListener('pageshow',update);addEventListener('storage',update);
 update();
})();
