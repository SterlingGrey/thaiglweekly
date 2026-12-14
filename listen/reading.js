(() => {
 const players=[...document.querySelectorAll('[data-reading] audio')];
 const stamp=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
 for(const audio of players){
  const root=audio.parentElement,get=selector=>root.querySelector(selector);
  const play=get('.voice-play'),icon=play.querySelector('path'),speed=get('.voice-speed'),range=get('input');
  function progress(){
   if(Number.isFinite(audio.duration))range.max=Math.round(audio.duration);
   range.value=Math.floor(audio.currentTime);
   range.setAttribute('aria-valuetext',stamp(audio.currentTime)+' of '+stamp(+range.max));
   get('output').textContent=stamp(audio.currentTime);
   range.style.setProperty('--read',100*range.value/range.max+'%');
  }
  function state(){
   play.setAttribute('aria-label',(audio.paused?'Play ':'Pause ')+play.dataset.title);
   icon.setAttribute('d',audio.paused?'M6 3L21 12 6 21Z':'M5 4h5v16H5zM14 4h5v16h-5z');
  }
  function seek(n){
    audio.currentTime=Math.max(0,Math.min(n,Number.isFinite(audio.duration)?audio.duration:+range.max));
    progress();
  }
  play.onclick=async()=>{
   if(!audio.paused)return audio.pause();
   get('.voice-error').textContent='';
   try{await audio.play()}catch(e){if(e.name!=='AbortError')get('.voice-error').textContent='The recording didn’t start. Try again or open the text.'}
  };
  speed.onclick=()=>{
   const rates=[1,1.25,1.5,2,.75];
   audio.playbackRate=rates[(rates.indexOf(audio.playbackRate)+1)%rates.length];
   speed.textContent=audio.playbackRate+'×';speed.setAttribute('aria-label','Playback speed, '+audio.playbackRate+' times');
  };
  get('.voice-back').onclick=()=>seek(audio.currentTime-15);
  range.oninput=()=>seek(Number(range.value));
  audio.onplay=()=>{players.filter(other=>other!==audio).forEach(other=>other.pause());state()};
  audio.onpause=state;audio.onended=state;
  audio.ontimeupdate=progress;audio.onloadedmetadata=progress;
  audio.onerror=()=>{get('.voice-error').textContent='Recording unavailable. The text is still available below.';state()};
  audio.controls=false;get('.audio-strip').hidden=false;progress();
 }
})();
