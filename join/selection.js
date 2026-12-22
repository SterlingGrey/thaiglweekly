// WebKit separates the magazine's tab storage from the same page in a member
// frame. A random, short-lived receipt identifies a single voluntary transfer.
// No media titles, episode marks or account data travel in the URL.
(() => {
  const prefix='tgw-copy:',limit=20*60*1000;
  const members='https://premium.thaiglweekly.com';
  try{
    for(const key of Object.keys(localStorage).filter(k=>k.startsWith(prefix))){
      let expires=0;
      try{expires=JSON.parse(localStorage.getItem(key)).until}catch{}
      if(!(expires>Date.now()&&expires<=Date.now()+limit))localStorage.removeItem(key);
    }
  }catch{}
  window.bringWeeklySelection=items=>{
    const receipt=crypto.randomUUID();
    localStorage.setItem(prefix+receipt,JSON.stringify({items,receipt,until:Date.now()+limit}));
    location.assign(members+'/#bring-'+receipt);
  };
})();
