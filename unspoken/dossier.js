(() => {
const group=document.querySelector('#archive .fileFilter');
if(!group)return;
const fileBtns=[...document.querySelectorAll('.fileFilter button')];
function filterPosts(by){
 let count=0;
 for(const a of document.querySelectorAll('.fileRow')){
  a.hidden=by!=='all' && a.dataset.by!==by;
  if(!a.hidden)count++;
 }
 for(const b of fileBtns)b.setAttribute('aria-pressed',b.dataset.show===by?'true':'false');
 document.getElementById('tally').textContent=count+' posts';
}
for(const b of fileBtns)b.addEventListener('click',()=>filterPosts(b.dataset.show));

group.hidden=false;
function revealPost(){
 if(/^#post[1-9]$/.test(location.hash)){
  filterPosts('all');
  document.getElementById(location.hash.slice(1)).scrollIntoView();
 }else if(location.hash==='#archive')filterPosts('all');
}
window.addEventListener('hashchange',revealPost);
revealPost();
})();