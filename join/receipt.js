// Only a direct frame inside the member origin can request a selection.
(() => {
  'use strict';
  const members='https://premium.thaiglweekly.com';
  if (window===parent || parent!==top) return;
  const hint='tgw-member-view';
  const send=(request,selection=null)=>parent.postMessage({type:'weekly:answer',request,selection},members);
  addEventListener('message',e=>{
    if(e.origin!==members||e.source!==parent||e.data?.type!=='weekly:request')return;
    const {request,mode,receipt}=e.data;
    const key=/^[a-f0-9-]{36}$/.test(receipt)?'tgw-copy:'+receipt:'';
    try{
      if(mode==='out'||mode==='inactive') {
        localStorage.removeItem(hint);
        if(mode==='out'&&key)localStorage.removeItem(key);
      } else if(mode==='open'){
        localStorage.setItem(hint,'1'); // A label only. Never authorizes an API call.
        if(key){
          const pick=JSON.parse(localStorage.getItem(key)||'null');
          localStorage.removeItem(key);
          if(pick?.receipt===receipt&&pick.until>Date.now()&&pick.until<=Date.now()+1200000)return send(request,pick);
        }
      }
    }catch{/* Storage is optional. The original list remains untouched. */}
    send(request);
  });
})();
